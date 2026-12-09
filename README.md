# Wisp — AI support from your own documentation

Wisp is a multi-tenant SaaS that turns a company's PDFs, web pages and notes into a support chatbot that **answers with citations**, lives on any website through a one-line widget, and **hands over to a human** when it should. It ships with an agent inbox, billing with plans and quotas, a public REST API, a background ingestion worker written in Go, and an eval suite that measures retrieval quality.

![Landing page](docs/screenshots/landing-light.png)

| Playground — each citation is tied to its passage | Inbox — a human takes over (dark mode) |
| --- | --- |
| ![Playground](docs/screenshots/playground.png) | ![Inbox](docs/screenshots/inbox-dark.png) |

| Knowledge base — bulk upload and bulk actions | Widget on a customer site (dark mode) |
| --- | --- |
| ![Knowledge base](docs/screenshots/knowledge-base.png) | ![Widget](docs/screenshots/widget-dark.png) |

| Adjust plan | Settings (dark mode) |
| --- | --- |
| ![Adjust plan](docs/screenshots/billing-adjust.png) | ![Settings](docs/screenshots/settings-dark.png) |

| Overview | API reference |
| --- | --- |
| ![Overview](docs/screenshots/overview.png) | ![API reference](docs/screenshots/api-docs.png) |

## What it does

- **Knowledge base** — upload many PDFs / `.txt` / `.md` files at once, add web pages (Google Docs links included) or paste text. A Go worker extracts the text, chunks it with overlap and page numbers, embeds it and stores vectors in PostgreSQL + pgvector. Select rows to re-index or delete in bulk.
- **RAG chat with citations** — every answer is grounded in the top-k chunks by cosine similarity; citations carry the source, page and score. The playground shows the retrieved context next to each answer, draws a thread from each citation to its passage, and tells apart what was cited from what was only retrieved.
- **Human handoff** — the model gets a `request_human` tool. Escalated conversations land in the inbox and the team is emailed; agents reply from the dashboard and the widget picks replies up live. The bot stays silent while a human owns the thread, and the transcript shows where it changed hands.
- **Embeddable widget** — `<script src=".../widget.js" data-bot-key="wsp_pk_…">`. 17 KB, framework-free, Shadow DOM, streaming, light/dark (`data-theme="auto"` follows the host page). Under each answer it lists the sources that answer cites; pressing one opens the passage.
- **Public API** — `POST /api/v1/chat` streams Server-Sent Events; `wsp_sk_` API keys (hashed); CORS with per-bot allowed origins. Reference at `/docs`.
- **Billing** — Free and Pro plans, usage meters and enforced quotas. "Adjust plan" runs Stripe Checkout (test mode works), schedules downgrades at period end, or — without Stripe keys — switches instantly in a clearly labelled demo mode.
- **Accounts** — email + password, forgot/reset password by email (SMTP), sessions revoked on reset.
- **Light and dark mode** — one token-based design system across marketing pages, dashboard, docs, emails and widget; no flash on load. Typefaces are bundled, so nothing is fetched from a font service.
- **Mock mode** — runs end to end with **no API keys**: deterministic hashing embeddings and an extractive answerer exercise every code path.
- **Evals** — `node evals/run.mjs` scores retrieval hit-rate, top-1 precision, keyword correctness, handoff accuracy, abstention and latency.

## The look

Wisp ties every answer to the passage it came from, so the interface is built around one device: **a thread with knots**. It appears only where it says something.

- A citation is a small numbered ring; in the playground a thread runs from the ring under an answer to the passage it points at.
- A conversation is a thread too. It is **iris** while the assistant holds it and turns **ember** at the message where a person takes over.
- The product sits on a **night frame** (the rail, the hero, code panels, toasts); each page is a light or dark stage set into it.
- Two voices in type: **SUSE** for everything Wisp says, **Literata** (a book serif) for passages quoted from your documents. Geist Mono is for code only.

All of it comes from the tokens in `web/src/app/globals.css`; the widget takes its accent from the bot's settings and keeps ember for the human.

## Architecture

```
                 ┌──────────────────────────── Next.js 16 (App Router, TypeScript) ───────────────────────────┐
  Browser ─────► │  Dashboard (RSC + Server Actions)   Public API /api/v1/*   Internal job API /api/internal/* │
  Widget  ─────► │  Better Auth · Drizzle ORM · Vercel AI SDK (Anthropic | OpenAI | mock) · Stripe · SMTP     │
                 └──────────────┬──────────────────────────────────────────────┬──────────────────────────────┘
                                │ SQL                                          │ HTTPS + shared secret
                 ┌──────────────▼──────────────┐                 ┌─────────────▼─────────────────────────────┐
                 │  PostgreSQL 17 + pgvector    │                 │  Go ingestion worker (stdlib only)        │
                 │  workspaces · sources ·      │                 │  lease job → download → pdftotext / HTML  │
                 │  ingest_jobs (SKIP LOCKED) · │                 │  → chunk → embed (worker pool) → report   │
                 │  chunks(vector 1536, HNSW) · │                 │  /healthz · /metrics (Prometheus)         │
                 │  conversations · messages    │                 └───────────────────────────────────────────┘
                 └──────────────────────────────┘
```

The worker never talks to the database. It leases jobs from the app over HTTP (`FOR UPDATE SKIP LOCKED` on the app side), so workers can run anywhere with only a URL and a secret. See [DECISIONS.md](DECISIONS.md) for the reasoning behind this and the other choices.

## Quick start (Docker)

Requirements: [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
cp .env.example .env          # Windows: copy .env.example .env
docker compose up --build -d  # db (pgvector) + web + worker
docker compose logs -f web    # shows the active configuration
```

Open <http://localhost:3000>, create an account (a workspace and a bot are created for you), add sources under **Knowledge base**, ask a question in **Playground**, then **Settings → Open the demo page** to try the widget on a stand-in customer site.

## Configuration: one `.env` file

All settings live in **one file: `.env` next to `docker-compose.yml`**. Docker passes it to the containers, and `npm run dev` / the Go worker read the same file, so there is nothing to keep in sync.

- After editing it with Docker: `docker compose up -d` (this re-creates the containers; restarting them from Docker Desktop does **not** re-read `.env`).
- After editing it in dev mode: stop and start `npm run dev` (and the worker).
- The server prints what it is using when it starts, and **Settings → Server configuration** shows the same:

```
[wisp] AI: anthropic (claude-haiku-5-5) · embeddings: mock · email: smtp (smtp.gmail.com) · billing: demo · url: http://localhost:3000
```

### AI model

```bash
ANTHROPIC_API_KEY=sk-ant-...     # adding a key is enough: the provider is picked automatically
CHAT_MODEL=claude-haiku-5-5      # optional; any model id from your provider's models page
# AI_PROVIDER=anthropic          # optional override: anthropic | openai | mock
```

Embeddings are separate, because Anthropic has no embedding API:

```bash
EMBEDDING_PROVIDER=mock          # free, keyword-level matching — fine for demos
# EMBEDDING_PROVIDER=openai      # real semantic search; needs OPENAI_API_KEY
```

After switching the embedding provider, sources indexed under the old one are flagged **Re-index needed** in the knowledge base (and ignored by search until you re-index them), because vectors from different models cannot be compared.

### Email (password reset, handoff notifications)

Any SMTP server works. Without SMTP settings, emails are printed to the server log (so "forgot password" is still testable: the reset link appears in `docker compose logs web`).

With Gmail:

1. Turn on **2-Step Verification** for the Google account (<https://myaccount.google.com/security>).
2. Create an **app password** at <https://myaccount.google.com/apppasswords> (name it "Wisp"). You get 16 characters.
3. Add to `.env` and restart:

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=you@gmail.com
SMTP_PASS=abcd efgh ijkl mnop        # the app password (spaces are fine)
EMAIL_FROM=Wisp <you@gmail.com>
```

Personal Gmail accounts can send about 500 emails a day, which is plenty for a demo. For a real product use a transactional provider (Resend, Postmark, Brevo…) — they all offer SMTP credentials that go in the same five variables.

### Stripe (test mode — free)

Without Stripe keys the app runs **demo billing**: "Adjust plan" switches plans instantly and nothing is charged. To use real Stripe Checkout with test cards:

1. In the Stripe dashboard switch to **Test mode** (or a Sandbox), create a product **Wisp Pro** with a recurring price (e.g. $29 / month) and copy the price id (`price_…`).
2. Copy the test secret key (`sk_test_…`) from the dashboard's API keys page.
3. Webhooks: install the [Stripe CLI](https://docs.stripe.com/stripe-cli), run `stripe login`, then `stripe listen --forward-to localhost:3000/api/billing/webhook` and copy the printed `whsec_…`.
4. Add to `.env` and restart:

```bash
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PRICE_PRO=price_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

5. **Billing → Adjust plan → Pro → Continue to checkout**, pay with `4242 4242 4242 4242`, any future date, any CVC. The webhook flips the workspace to Pro. Choosing Free afterwards schedules the downgrade for the end of the period; **Invoices & payment** opens Stripe's Customer Portal.

In production, add `https://your-domain/api/billing/webhook` as a webhook endpoint in the dashboard with the events `checkout.session.completed`, `customer.subscription.created/updated/deleted` and `invoice.payment_failed`.

### All variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | Public URL; used in emails, the widget snippet and auth |
| `BETTER_AUTH_SECRET` | dev value | Session signing secret — change before deploying |
| `WORKER_SECRET` | dev value | Shared secret between app and worker |
| `DATABASE_URL` | `postgres://wisp:wisp@localhost:5432/wisp` | Used in dev mode; Docker overrides it |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | — | Provider keys |
| `AI_PROVIDER` | auto | `anthropic` \| `openai` \| `mock`; auto picks the provider you have a key for |
| `CHAT_MODEL` | provider default | e.g. `claude-haiku-5-5`, `gpt-4.1-mini` |
| `EMBEDDING_PROVIDER` / `EMBEDDING_MODEL` | `mock` / `text-embedding-3-small` | Vector search |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `EMAIL_FROM` | — | Outgoing email |
| `STRIPE_SECRET_KEY` `STRIPE_PRICE_PRO` `STRIPE_WEBHOOK_SECRET` | — | Stripe Billing |
| `BILLING_DEMO` | `true` | Set `false` to disable demo plan switching when Stripe is not configured |
| `OPENAI_BASE_URL` / `ANTHROPIC_BASE_URL` | — | Proxies or OpenAI-compatible servers (Ollama, LM Studio) |
| `WORKER_APP_URL` | `http://web:3000` | Where a dockerised worker reaches the app |
| `WORKER_CONCURRENCY`, `EMBED_CONCURRENCY`, `EMBED_BATCH_SIZE` | 2, 4, 32 | Worker tuning |
| `DB_POOL_MAX`, `UPLOAD_DIR` | 10, `./data/uploads` | App tuning |

## Development setup

```bash
cp .env.example .env                      # in the repo root (shared with Docker)
docker compose up -d db                   # Postgres + pgvector on localhost:5432

cd web
npm install
npm run db:migrate
npm run dev                               # http://localhost:3000

# second terminal — the worker (Go 1.24 + poppler-utils / pdftotext on PATH)
cd services/worker
go run .
```

On Windows the easiest way to get `pdftotext` is to run only the worker in Docker and point it at your dev server. Add `WORKER_APP_URL=http://host.docker.internal:3000` to `.env`, then:

```powershell
docker compose up -d --build --no-deps worker
```

Useful scripts (in `web/`): `npm run typecheck`, `npm run lint`, `npm run db:generate` (new migration after editing the Drizzle schema), `npm run db:studio`, `npm run widget:watch`.

## API in 30 seconds

```bash
curl -N http://localhost:3000/api/v1/chat \
  -H "Authorization: Bearer wsp_sk_..." -H "Content-Type: application/json" \
  -d '{"message":"What is your refund policy?"}'
```

```
event: meta        {"conversationId":"…","userMessageId":"…"}
event: citations   [{"sourceName":"refund-policy.pdf","page":2,"score":0.91,"excerpt":"…"}]
event: delta       {"text":"Refunds are available within 30 days [1]."}
event: handoff     {"reason":"…"}            # only when escalated
event: done        {"messageId":"…"}
```

`GET /api/v1/conversations/:id?after=<ISO>` returns status and messages, each assistant message with its `citations` (the widget uses it to receive agent replies and to restore a conversation); `GET /api/v1/bot` returns widget config. Full reference at `/docs`.

## Testing

```bash
cd services/worker && go test ./...        # chunker, extractors, URL rewriting, .env loader, mock embedder, worker end-to-end
cd web && npm run typecheck && npm run lint && npm run build
```

`embed_test.go` verifies the Go mock embedder against a fixture generated from the TypeScript implementation (`npm run embed:fixture`), so both sides produce identical vectors.

Integration points can be pointed at local fakes: `ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL` for the model provider, `STRIPE_API_BASE` for [stripe-mock](https://github.com/stripe/stripe-mock), and any local SMTP sink for email.

## Evals

```bash
node evals/run.mjs --url http://localhost:3000 --key wsp_pk_...
```

Add the two fixtures from `evals/fixtures/` to the workspace first. Latest run in **mock mode** (hashing embeddings, extractive answers):

| Metric | Result |
| --- | --- |
| Retrieval hit@k | 100% (7/7) |
| Retrieval top-1 | 86% (6/7) |
| Keyword correctness | 86% (6/7) |
| Handoff accuracy | 100% (9/9) |
| Abstention on out-of-scope | 100% (1/1) |
| Time to first token | ~40 ms |

The one miss ("refund on an annual plan after 20 days" ranks the shipping FAQ first because of the shared word *days*) is exactly the failure bag-of-words similarity has and dense embeddings don't — which is why the suite exists: set `EMBEDDING_PROVIDER=openai`, re-index, re-run, compare.

## Project structure

```
.env.example              every setting, documented (copy to .env)
docker-compose.yml        db + web + worker
web/                      Next.js app
  src/app/                routes: landing, (auth), app/* dashboard, api/*, demo, docs
  src/app/globals.css     design tokens (light + dark) — the only place colours are defined
  src/app/fonts/          bundled typefaces (SUSE, Literata) and their licence; loaded in src/app/fonts.ts
  src/components/ui/      Button, Input, Card, Modal, Toast, CodeBlock, ThemeToggle, Knot, ThreadLink, LocalTime
  src/lib/ai/             embedding.ts · retrieval.ts (pgvector) · llm.ts (providers + mock) · chat.ts (SSE pipeline)
  src/lib/billing.ts      plans, quotas, Stripe checkout/portal/webhook sync, plan changes
  src/lib/mail.ts         SMTP mailer with console fallback
  src/lib/jobs.ts         job leasing (SKIP LOCKED), completion, retries with backoff
  src/lib/env.ts          configuration + validation warnings
  src/widget/             embeddable widget source → public/widget.js (esbuild)
  scripts/                with-env.mjs (loads the root .env), migrate.mjs, build-widget.mjs
  drizzle/                SQL migrations
services/worker/          Go ingestion worker (main.go, internal/{api,extract,chunk,embed,worker})
evals/                    questions.json · run.mjs · fixtures/
```

## Roadmap

- Telegram / WhatsApp channels (the public API and conversation model are channel-agnostic)
- Hybrid search (BM25 + vectors) and re-ranking; OCR for scanned PDFs
- Team invitations UI (memberships and roles exist)
- Private Google Drive / Notion sources through OAuth
- LLM-graded evals and a cost-per-answer report

## License

MIT
