// Command worker is Wisp's ingestion service: it leases jobs from the app,
// extracts text from PDFs / web pages / pasted text, chunks it, computes
// embeddings and reports the result back. It needs nothing but an URL and a
// shared secret, so it can run next to the app or on a separate machine.
package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"wisp/worker/internal/api"
	"wisp/worker/internal/worker"
)

func main() {
	log := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))

	// Share the repo-root .env with the web app when started with `go run .`
	// (APP_URL in that file is the public URL, which in dev is also where the
	// app listens). Docker passes real environment variables instead.
	if path, n := loadDotEnv(".env", "../../.env"); path != "" {
		log.Info("loaded .env", "path", path, "variables", n)
	}

	appURL := envOr("APP_URL", "http://localhost:3000")
	secret := os.Getenv("WORKER_SECRET")
	if secret == "" {
		secret = "dev-worker-secret" // same development default as the app
		log.Warn("WORKER_SECRET is not set; using the development default (set it in .env for production)")
	}
	host, _ := os.Hostname()
	workerID := envOr("WORKER_ID", fmt.Sprintf("%s-%d", host, os.Getpid()))

	cfg := worker.Config{
		Concurrency:      envInt("WORKER_CONCURRENCY", 2),
		EmbedConcurrency: envInt("EMBED_CONCURRENCY", 4),
		EmbedBatchSize:   envInt("EMBED_BATCH_SIZE", 32),
		PollInterval:     time.Duration(envInt("POLL_INTERVAL_MS", 2000)) * time.Millisecond,
		OpenAIKey:        os.Getenv("OPENAI_API_KEY"),
	}

	client := api.New(appURL, secret, workerID)
	w := worker.New(client, cfg, log)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	// Health + metrics endpoint.
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(rw http.ResponseWriter, _ *http.Request) {
		rw.Header().Set("Content-Type", "application/json")
		fmt.Fprintf(rw, `{"ok":true,"workerId":%q,"inFlight":%d}`, workerID, w.Metrics.InFlight.Load())
	})
	mux.HandleFunc("GET /metrics", func(rw http.ResponseWriter, _ *http.Request) {
		m := w.Metrics
		rw.Header().Set("Content-Type", "text/plain; version=0.0.4")
		fmt.Fprintf(rw, "# TYPE wisp_worker_jobs_processed_total counter\nwisp_worker_jobs_processed_total %d\n", m.JobsProcessed.Load())
		fmt.Fprintf(rw, "# TYPE wisp_worker_jobs_failed_total counter\nwisp_worker_jobs_failed_total %d\n", m.JobsFailed.Load())
		fmt.Fprintf(rw, "# TYPE wisp_worker_chunks_embedded_total counter\nwisp_worker_chunks_embedded_total %d\n", m.ChunksEmbedded.Load())
		fmt.Fprintf(rw, "# TYPE wisp_worker_job_duration_seconds summary\nwisp_worker_job_duration_seconds_sum %.3f\nwisp_worker_job_duration_seconds_count %d\n",
			float64(m.JobSecondsSum.Load())/1000, m.JobCount.Load())
		fmt.Fprintf(rw, "# TYPE wisp_worker_jobs_in_flight gauge\nwisp_worker_jobs_in_flight %d\n", m.InFlight.Load())
	})
	srv := &http.Server{Addr: envOr("WORKER_ADDR", ":8090"), Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	go func() {
		log.Info("worker http listening", "addr", srv.Addr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Error("http server", "err", err)
		}
	}()

	log.Info("worker starting", "app", appURL, "workerId", workerID, "concurrency", cfg.Concurrency)
	w.Run(ctx) // blocks until SIGINT/SIGTERM; lets in-flight jobs finish

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
	log.Info("worker stopped")
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func envInt(key string, def int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}
