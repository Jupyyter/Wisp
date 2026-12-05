package worker

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"wisp/worker/internal/api"
)

// fakeApp simulates the Next.js internal job API with one text job queued.
type fakeApp struct {
	mu        sync.Mutex
	leased    bool
	completed []map[string]any
	failed    []map[string]any
	heartbeat int
}

func (f *fakeApp) handler(t *testing.T) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/internal/jobs/next", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Worker-Secret") != "s3cret" {
			w.WriteHeader(401)
			return
		}
		f.mu.Lock()
		defer f.mu.Unlock()
		if f.leased {
			_, _ = w.Write([]byte(`{"job":null}`))
			return
		}
		f.leased = true
		content := strings.Repeat("Refunds are processed within seven business days. ", 60)
		_ = json.NewEncoder(w).Encode(map[string]any{"job": map[string]any{
			"id": "job-1", "sourceId": "src-1", "workspaceId": "ws-1", "attempt": 1,
			"source":       map[string]any{"type": "text", "name": "policy.txt", "content": content},
			"embedding":    map[string]any{"provider": "mock", "model": "mock", "dimensions": 128},
			"chunking":     map[string]any{"maxChars": 600, "overlapChars": 60},
			"leaseSeconds": 3,
		}})
	})
	mux.HandleFunc("POST /api/internal/jobs/{id}/complete", func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var m map[string]any
		_ = json.Unmarshal(body, &m)
		f.mu.Lock()
		f.completed = append(f.completed, m)
		f.mu.Unlock()
		_, _ = w.Write([]byte(`{"ok":true}`))
	})
	mux.HandleFunc("POST /api/internal/jobs/{id}/fail", func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var m map[string]any
		_ = json.Unmarshal(body, &m)
		f.mu.Lock()
		f.failed = append(f.failed, m)
		f.mu.Unlock()
		_, _ = w.Write([]byte(`{"ok":true}`))
	})
	mux.HandleFunc("POST /api/internal/jobs/{id}/heartbeat", func(w http.ResponseWriter, _ *http.Request) {
		f.mu.Lock()
		f.heartbeat++
		f.mu.Unlock()
		_, _ = w.Write([]byte(`{"ok":true}`))
	})
	return mux
}

func TestWorkerProcessesTextJobEndToEnd(t *testing.T) {
	app := &fakeApp{}
	srv := httptest.NewServer(app.handler(t))
	defer srv.Close()

	client := api.New(srv.URL, "s3cret", "test-worker")
	w := New(client, Config{Concurrency: 1, PollInterval: 50 * time.Millisecond, EmbedBatchSize: 4, EmbedConcurrency: 2},
		slog.New(slog.NewTextHandler(io.Discard, nil)))

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() { w.Run(ctx); close(done) }()

	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		app.mu.Lock()
		n := len(app.completed)
		app.mu.Unlock()
		if n == 1 {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	cancel()
	<-done

	app.mu.Lock()
	defer app.mu.Unlock()
	if len(app.failed) != 0 {
		t.Fatalf("job failed: %+v", app.failed)
	}
	if len(app.completed) != 1 {
		t.Fatalf("expected 1 completion, got %d", len(app.completed))
	}
	chunks, _ := app.completed[0]["chunks"].([]any)
	if len(chunks) < 4 {
		t.Fatalf("expected several chunks, got %d", len(chunks))
	}
	first := chunks[0].(map[string]any)
	emb := first["embedding"].([]any)
	if len(emb) != 128 {
		t.Errorf("embedding dims = %d, want 128", len(emb))
	}
	if first["content"] == "" || first["tokenCount"].(float64) == 0 {
		t.Errorf("chunk payload incomplete: %+v", first)
	}
	if w.Metrics.JobsProcessed.Load() != 1 || w.Metrics.ChunksEmbedded.Load() != int64(len(chunks)) {
		t.Errorf("metrics not updated: processed=%d chunks=%d", w.Metrics.JobsProcessed.Load(), w.Metrics.ChunksEmbedded.Load())
	}
}

func TestWorkerReportsUnprocessableWithoutRetry(t *testing.T) {
	app := &fakeApp{}
	mux := app.handler(t).(*http.ServeMux)
	// Override the lease to hand out a job with an unknown type.
	override := http.NewServeMux()
	override.HandleFunc("POST /api/internal/jobs/next", func(w http.ResponseWriter, _ *http.Request) {
		app.mu.Lock()
		defer app.mu.Unlock()
		if app.leased {
			_, _ = w.Write([]byte(`{"job":null}`))
			return
		}
		app.leased = true
		_, _ = w.Write([]byte(`{"job":{"id":"job-2","sourceId":"s","workspaceId":"w","attempt":1,
			"source":{"type":"docx","name":"x.docx"},"embedding":{"provider":"mock","model":"m","dimensions":8},
			"chunking":{"maxChars":500,"overlapChars":50},"leaseSeconds":3}}`))
	})
	override.Handle("/", mux)
	srv := httptest.NewServer(override)
	defer srv.Close()

	client := api.New(srv.URL, "s3cret", "test-worker")
	w := New(client, Config{Concurrency: 1, PollInterval: 30 * time.Millisecond}, slog.New(slog.NewTextHandler(io.Discard, nil)))
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	go w.Run(ctx)

	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		app.mu.Lock()
		n := len(app.failed)
		app.mu.Unlock()
		if n == 1 {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	app.mu.Lock()
	defer app.mu.Unlock()
	if len(app.failed) != 1 {
		t.Fatalf("expected one failure report, got %d", len(app.failed))
	}
	if retry, _ := app.failed[0]["retryable"].(bool); retry {
		t.Errorf("unknown source type must not be retryable: %+v", app.failed[0])
	}
}
