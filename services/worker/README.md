# Wisp ingestion worker (Go)

Leases ingest jobs from the app, extracts text (PDF via poppler `pdftotext`, HTML via a readability-style stripper, Google Docs links via their text export, raw text), chunks it, computes embeddings (OpenAI or the deterministic mock) with a bounded worker pool, and reports chunks back. Standard library only.

```bash
go run .            # reads the repo-root .env (APP_URL, WORKER_SECRET, OPENAI_API_KEY)
go test ./...
curl localhost:8090/healthz ; curl localhost:8090/metrics
```

| Env | Default | |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | the Next.js app |
| `WORKER_SECRET` | dev default | must equal the app's `WORKER_SECRET` |
| `WORKER_CONCURRENCY` | 2 | jobs processed in parallel |
| `EMBED_CONCURRENCY` / `EMBED_BATCH_SIZE` | 4 / 32 | embedding requests in flight / chunks per request |
| `POLL_INTERVAL_MS` | 2000 | idle poll interval (with jitter + backoff on errors) |
| `WORKER_ADDR` | `:8090` | health + metrics endpoint |
| `OPENAI_API_KEY` | — | only needed when a job asks for `openai` embeddings |

Packages: `internal/api` (HTTP client), `internal/extract` (pdf, html, text), `internal/chunk`, `internal/embed` (openai, mock), `internal/worker` (pipeline, retries, heartbeats, metrics).
