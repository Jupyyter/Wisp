// Package worker runs the ingest pipeline: lease -> extract -> chunk -> embed -> report.
package worker

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"math/rand/v2"
	"sync"
	"sync/atomic"
	"time"

	"wisp/worker/internal/api"
	"wisp/worker/internal/chunk"
	"wisp/worker/internal/embed"
	"wisp/worker/internal/extract"
)

// Metrics are plain atomic counters exposed on /metrics in Prometheus text format.
type Metrics struct {
	JobsProcessed  atomic.Int64
	JobsFailed     atomic.Int64
	ChunksEmbedded atomic.Int64
	JobSecondsSum  atomic.Int64 // milliseconds, summed
	JobCount       atomic.Int64
	InFlight       atomic.Int64
}

type Config struct {
	Concurrency      int           // parallel jobs
	EmbedConcurrency int           // parallel embedding batches inside one job
	EmbedBatchSize   int           // chunks per embedding request
	PollInterval     time.Duration // wait when the queue is empty
	OpenAIKey        string
}

type Worker struct {
	client  *api.Client
	cfg     Config
	log     *slog.Logger
	Metrics *Metrics
}

func New(client *api.Client, cfg Config, log *slog.Logger) *Worker {
	if cfg.Concurrency <= 0 {
		cfg.Concurrency = 2
	}
	if cfg.EmbedConcurrency <= 0 {
		cfg.EmbedConcurrency = 4
	}
	if cfg.EmbedBatchSize <= 0 {
		cfg.EmbedBatchSize = 32
	}
	if cfg.PollInterval <= 0 {
		cfg.PollInterval = 2 * time.Second
	}
	return &Worker{client: client, cfg: cfg, log: log, Metrics: &Metrics{}}
}

// Run starts the polling loops and blocks until ctx is cancelled. In-flight
// jobs are allowed to finish (graceful shutdown).
func (w *Worker) Run(ctx context.Context) {
	var wg sync.WaitGroup
	for i := 0; i < w.cfg.Concurrency; i++ {
		wg.Add(1)
		go func(n int) {
			defer wg.Done()
			w.loop(ctx, n)
		}(i)
	}
	wg.Wait()
}

func (w *Worker) loop(ctx context.Context, n int) {
	log := w.log.With("loop", n)
	backoff := w.cfg.PollInterval
	for {
		if ctx.Err() != nil {
			return
		}
		job, err := w.client.LeaseNext(ctx)
		if err != nil {
			if ctx.Err() != nil {
				return
			}
			log.Warn("lease failed", "err", err)
			sleep(ctx, jitter(backoff))
			backoff = min(backoff*2, 30*time.Second)
			continue
		}
		backoff = w.cfg.PollInterval
		if job == nil {
			sleep(ctx, jitter(w.cfg.PollInterval))
			continue
		}
		// Shutdown must wait for this job: use a detached context for the work
		// itself but stop heartbeats when ctx ends.
		w.process(context.WithoutCancel(ctx), job)
	}
}

func (w *Worker) process(ctx context.Context, job *api.Job) {
	log := w.log.With("job", job.ID, "source", job.Source.Name, "type", job.Source.Type, "attempt", job.Attempt)
	started := time.Now()
	w.Metrics.InFlight.Add(1)
	defer w.Metrics.InFlight.Add(-1)

	// Keep the lease alive while we work.
	hbCtx, stopHB := context.WithCancel(ctx)
	defer stopHB()
	go w.heartbeat(hbCtx, job)

	chunks, charCount, err := w.ingest(ctx, job, log)
	if err != nil {
		retryable := !errors.Is(err, extract.ErrUnprocessable)
		var re *embed.RetryableError
		if errors.As(err, &re) {
			retryable = true
		}
		log.Error("job failed", "err", err, "retryable", retryable)
		w.Metrics.JobsFailed.Add(1)
		if ferr := w.client.Fail(ctx, job.ID, err.Error(), retryable); ferr != nil {
			log.Error("could not report failure", "err", ferr)
		}
		return
	}

	if err := w.client.Complete(ctx, job.ID, chunks, charCount); err != nil {
		log.Error("could not report completion", "err", err)
		w.Metrics.JobsFailed.Add(1)
		return
	}
	elapsed := time.Since(started)
	w.Metrics.JobsProcessed.Add(1)
	w.Metrics.ChunksEmbedded.Add(int64(len(chunks)))
	w.Metrics.JobSecondsSum.Add(elapsed.Milliseconds())
	w.Metrics.JobCount.Add(1)
	log.Info("job done", "chunks", len(chunks), "chars", charCount, "took", elapsed.Round(time.Millisecond))
}

func (w *Worker) heartbeat(ctx context.Context, job *api.Job) {
	interval := time.Duration(job.LeaseSeconds) * time.Second / 3
	if interval <= 0 {
		interval = 30 * time.Second
	}
	t := time.NewTicker(interval)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if err := w.client.Heartbeat(ctx, job.ID); err != nil {
				w.log.Warn("heartbeat failed", "job", job.ID, "err", err)
			}
		}
	}
}

// ingest runs extract -> chunk -> embed for one job.
func (w *Worker) ingest(ctx context.Context, job *api.Job, log *slog.Logger) ([]api.ResultChunk, int, error) {
	var segments []chunk.Segment
	var err error

	switch job.Source.Type {
	case "pdf":
		data, derr := w.client.DownloadFile(ctx, job.ID)
		if derr != nil {
			return nil, 0, derr
		}
		segments, err = extract.PDF(ctx, data)
	case "url":
		if job.Source.URL == nil {
			return nil, 0, fmt.Errorf("%w: url source without url", extract.ErrUnprocessable)
		}
		_, segments, err = extract.URL(ctx, *job.Source.URL)
	case "text":
		content := ""
		if job.Source.Content != nil {
			content = *job.Source.Content
		}
		segments, err = extract.Text(content)
	default:
		return nil, 0, fmt.Errorf("%w: unknown source type %q", extract.ErrUnprocessable, job.Source.Type)
	}
	if err != nil {
		return nil, 0, err
	}

	charCount := 0
	for _, s := range segments {
		charCount += len(s.Text)
	}
	pieces := chunk.Split(segments, chunk.Options{MaxChars: job.Chunking.MaxChars, OverlapChars: job.Chunking.OverlapChars})
	if len(pieces) == 0 {
		return nil, 0, fmt.Errorf("%w: nothing to index", extract.ErrUnprocessable)
	}
	log.Info("extracted", "segments", len(segments), "chunks", len(pieces), "chars", charCount)

	embedder, err := embed.New(job.Embedding, w.cfg.OpenAIKey)
	if err != nil {
		return nil, 0, fmt.Errorf("%w: %v", extract.ErrUnprocessable, err)
	}

	vectors, err := w.embedAll(ctx, embedder, pieces)
	if err != nil {
		return nil, 0, err
	}

	out := make([]api.ResultChunk, len(pieces))
	for i, p := range pieces {
		out[i] = api.ResultChunk{Chunk: p, Embedding: vectors[i]}
	}
	return out, charCount, nil
}

// embedAll embeds chunks in batches, running up to EmbedConcurrency batches
// at once with a semaphore (a bounded worker pool).
func (w *Worker) embedAll(ctx context.Context, e embed.Embedder, pieces []chunk.Chunk) ([][]float32, error) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	vectors := make([][]float32, len(pieces))
	sem := make(chan struct{}, w.cfg.EmbedConcurrency)
	errCh := make(chan error, 1)
	var wg sync.WaitGroup

	for start := 0; start < len(pieces); start += w.cfg.EmbedBatchSize {
		end := min(start+w.cfg.EmbedBatchSize, len(pieces))
		select {
		case sem <- struct{}{}:
		case <-ctx.Done():
			wg.Wait()
			return nil, firstErr(errCh, ctx.Err())
		}
		wg.Add(1)
		go func(start, end int) {
			defer wg.Done()
			defer func() { <-sem }()
			texts := make([]string, end-start)
			for i := start; i < end; i++ {
				texts[i-start] = pieces[i].Content
			}
			vecs, err := e.Embed(ctx, texts)
			if err != nil {
				select {
				case errCh <- err:
				default:
				}
				cancel()
				return
			}
			copy(vectors[start:end], vecs)
		}(start, end)
	}
	wg.Wait()
	if err := firstErr(errCh, nil); err != nil {
		return nil, err
	}
	for i, v := range vectors {
		if len(v) != e.Dimensions() {
			return nil, fmt.Errorf("chunk %d: embedding has %d dims, expected %d", i, len(v), e.Dimensions())
		}
	}
	return vectors, nil
}

func firstErr(ch chan error, fallback error) error {
	select {
	case err := <-ch:
		return err
	default:
		return fallback
	}
}

func sleep(ctx context.Context, d time.Duration) {
	select {
	case <-ctx.Done():
	case <-time.After(d):
	}
}

func jitter(d time.Duration) time.Duration {
	return d + time.Duration(rand.Int64N(int64(d)/4+1))
}
