# Wisp — AI support from your own documentation

Wisp is a multi-tenant SaaS that turns a company's PDFs, web pages and notes into a support chatbot that **answers with citations**, lives on any website through a one-line widget, and **hands over to a human** when it should. An account can have any number of **chatbots**, each with its own name, face, knowledge base and inbox, and bring other people in to manage them with **invite links** and roles. It ships with an agent inbox, plans billed per account (one subscription covers all of a person's chatbots, with enforced limits), a public REST API, a background ingestion worker written in Go, and an eval suite that measures retrieval quality.

![Landing page](docs/screenshots/landing-light.png)

| Chatbots — the home page, where each one says how it is doing | Assistant — every chatbot's pages are painted in its own colour (dark mode) |
| --- | --- |
| ![Chatbots](docs/screenshots/chatbots.png) | ![Assistant](docs/screenshots/assistant-dark.png) |

| Knowledge base — every source, how often answers cite it, and the open document beside the list | Playground — each citation is tied to its passage and the sentence in it |
| --- | --- |
| ![Knowledge base](docs/screenshots/knowledge-base.png) | ![Playground](docs/screenshots/playground.png) |

| Inbox — the list, and the open conversation where a person takes over (dark mode) | Widget on a customer site (dark mode) |
| --- | --- |
| ![Inbox](docs/screenshots/inbox-dark.png) | ![Widget](docs/screenshots/widget-dark.png) |

| Account settings → Profile — how the team sees you | Account settings → Billing — plan, card and invoices (dark mode) |
| --- | --- |
| ![Profile](docs/screenshots/account.png) | ![Billing](docs/screenshots/account-billing-dark.png) |

| Plans — what each plan gives, and paying for Pro | Account settings → Usage — all your chatbots against one plan |
| --- | --- |
| ![Plans](docs/screenshots/plans.png) | ![Usage](docs/screenshots/account-usage.png) |

| Managers — invite links and roles (dark mode) | Widget — its colour, a live preview and the snippet |
| --- | --- |
| ![Managers](docs/screenshots/managers-dark.png) | ![Widget page](docs/screenshots/widget-settings.png) |

| Accepting an invite | API reference |
| --- | --- |
| ![Invite](docs/screenshots/invite.png) | ![API reference](docs/screenshots/api-docs.png) |

## What it does

- **Chatbots** — the home page is all of an account's chatbots: each one speaks up in its own bubble with who is waiting for a person, what it was last asked and its last 30 days of chats. Choosing one opens its folder in the menu, on its inbox: Inbox, Knowledge base and Playground, then its **Settings** (Assistant, Widget, API, Managers). Every chatbot has an address of its own (`/app/<chatbot>/…`).
- **Faces** — a chatbot has one name and one picture, and customers see the same ones at the top of the chat. Without a picture it gets a face: a wisp of hair, two eyes and a mouth in one line, on its own colour. There are 336 of them, and **Another face** draws a new one. Both the dashboard and the widget draw them from one small file.
- **Managers** — other people join a chatbot through **invite links** (role, how long the link works, how many people may use it; links can be turned off). Roles are **owner** (deleting the chatbot; it runs on the owner's plan), **admin** (knowledge base, assistant, widget, API keys, managers) and **agent** (inbox and playground; the knowledge base read-only); every server action and route checks them. Ownership can be transferred, and anyone but the owner can leave.
- **Knowledge base** — upload many PDFs / `.txt` / `.md` files at once, add web pages (Google Docs links included) or paste text. A Go worker extracts the text, chunks it with overlap and page numbers, embeds it and stores vectors in PostgreSQL + pgvector. The list shows how often answers cited each source in the last 30 days, so you see which documents do the work; tick rows to re-index or delete in bulk. A source opens beside the list as a reader: its pages, every passage that was indexed (with the overlap in grey), and how often each passage was cited.
- **RAG chat with citations** — every answer is grounded in the top-k chunks by cosine similarity; citations carry the source, page and score. The playground shows what was retrieved next to each answer, draws a line from each citation to its passage, marks the sentences the answer rests on, and tells apart what was used from what was only found.
- **Human handoff** — the model gets a `request_human` tool. Escalated conversations go to the top of the inbox and the chatbot's managers are emailed; agents reply from the dashboard and the widget picks replies up live. The inbox is one screen, the list on the left and the open conversation on the right. The bot stays silent while a human owns the thread, and the transcript shows where it changed hands.
- **Embeddable widget** — `<script src=".../widget.js" data-bot-key="wsp_pk_…">`. 20 KB, framework-free, Shadow DOM, streaming, light/dark (`data-theme="auto"` follows the host page). It takes the chatbot's colour and its picture or face, and its text stays readable on any colour you pick. Under each answer it lists the sources that answer cites; pressing one opens the passage. On a site that changes pages without loading them (React, Vue…) the chat stays; `window.wispWidget.remove()` takes it off.
- **Public API** — `POST /api/v1/chat` streams Server-Sent Events; `wsp_sk_` API keys (hashed); CORS with per-bot allowed origins. Reference at `/docs`.
- **Billing per account** — a plan (Free or Pro) belongs to a person, not to a chatbot. Everything their chatbots use counts against the owner's limits, whoever did the work, and the limits are enforced; Pro has no limit on chatbots or managers. A plan is private: only its owner sees it (next to their name at the bottom of the menu), and the other managers never learn it. **Billing** shows the plan, its monthly price, the next payment date, the **saved card** (entered on Stripe's own page) and the invoices; **Change plan** opens the **Plans** page, which explains both plans and pays for Pro with the saved card without leaving Wisp — or on Stripe Checkout when there is none. Downgrades wait for the end of the paid month. `BILLING_DEMO=true` switches plans instantly without Stripe, in a clearly labelled demo mode.
- **Account settings** — one popup, opened from the profile menu (**Your account**, **Usage**) and centred over the blurred, frozen page. Which tab is open is part of the address, so the browser's Back button does what you expect: **Change plan** opens the Plans page, and Back returns to the popup on Billing. Three tabs: **Profile** (the card other managers see — picture, username, email — where a click on the picture changes or removes it; the username; a password change by email link), **Billing** and **Usage** (every meter, and the figures per chatbot). Sign-up is email + password with a confirmation link (an account only works once its owner has opened the link), or "Continue with Google / GitHub". Forgot/reset password by email (SMTP), sessions revoked on reset.
- **Light and dark mode** — one click on the sun or moon switches the whole site at once; no flash on load. One token-based design system covers marketing pages, dashboard, docs, emails and widget, and every text colour has a contrast of at least 4.5:1 on its background in both themes, whatever colour the chatbot has. Typefaces are bundled, so nothing is fetched from a font service.
- **Quick pages** — changing pages shows no placeholder: the page you are on stays until the next one is complete, and what you clicked lights up at once. With app and database on one machine that took 30 to 130 ms in a production build.
- **Mock mode** — runs end to end with **no API keys**: deterministic hashing embeddings and an extractive answerer exercise every code path.
- **Evals** — `node evals/run.mjs` scores retrieval hit-rate, top-1 precision, keyword correctness, handoff accuracy, abstention and latency.

## The look

**Every chatbot has a room of its own.** The dashboard is painted in the colour of the chatbot that is open: the menu, the wallpaper, and whatever is selected. Go to another chatbot and you are in another room, so you always see whose inbox you are in. The home page, the plans and the public pages are in Wisp's own blue.

- **One colour is enough.** All colours of a room are computed in CSS from that single value. Only its hue and strength are used and the lightness is fixed, so any colour you pick on the Widget page stays readable in both themes, yellow, black and white included.
- **The menu is a painted panel on the left**, never a bar at the top. All your chatbots are in it, and the open one is a folder with its pages inside. On phones the pages are in a bar at the bottom, under the thumb.
- **Whatever is selected is filled in** with the room's colour: a page in the menu, a conversation, a document, a filter. Where that would hide what you choose (a colour, a role, your plan), it gets a thick outline and a tick.
- **The wallpaper is a chat's**, with doodles of the things support is about, drawn with the same line as the chatbots' faces. Pages are cards on it, as tall as what is in them.
- **People are yellow**, in every room and in the chat on the website: whoever is waiting, what your team wrote, the Reply button.
- **A line** ties a citation to the passage it came from, and is used for nothing else.
- **Shapes have meanings too.** Documents are sheets with square corners, chatbots are rounded squares, people are circles.
- Two voices in type: **Rubik** for everything Wisp says, **Literata** (a book serif) for passages quoted from your documents. Geist Mono is for code only.

All of it comes from the tokens in `web/src/app/globals.css`.

## Architecture

```
                 ┌──────────────────────────── Next.js 16 (App Router, TypeScript) ───────────────────────────┐
  Browser ─────► │  Dashboard (RSC + Server Actions)   Public API /api/v1/*   Internal job API /api/internal/* │
  Widget  ─────► │  Better Auth · Drizzle ORM · Vercel AI SDK (Anthropic | OpenAI | mock) · Stripe · SMTP     │
                 └──────────────┬──────────────────────────────────────────────┬──────────────────────────────┘
                                │ SQL                                          │ HTTPS + shared secret
                 ┌──────────────▼──────────────┐                 ┌─────────────▼─────────────────────────────┐
                 │  PostgreSQL 17 + pgvector    │                 │  Go ingestion worker (stdlib only)        │
                 │  chatbots · sources ·        │                 │  lease job → download → pdftotext / HTML  │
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

Open <http://localhost:3000>, create an account and make your first chatbot, add sources under **Knowledge base**, ask a question in **Playground**, then **Widget → Try it on the demo page** to try the chat on a stand-in customer site. To bring someone in, create an invite link under **Managers** and open it in another browser. Your plan, its limits and what your chatbots use are under the profile menu → **Usage**.

**Coming from a version with projects?** The database is updated by itself when the new version starts. Each project and its assistant become one chatbot, with the assistant's name (or the project's, if the assistant was still called "Assistant"), and its members become managers. Sources, conversations, pictures, API keys, invite links, widget snippets and old addresses all keep working. It is a one-way change, so make a copy of the database first if you may want to go back: `docker compose exec db pg_dump -U wisp -f /tmp/backup.sql wisp`, then `docker compose cp db:/tmp/backup.sql backup.sql`.

## Configuration: one `.env` file

All settings live in **one file: `.env` next to `docker-compose.yml`**. Docker passes it to the containers, and `npm run dev` / the Go worker read the same file, so there is nothing to keep in sync.

- After editing it with Docker: `docker compose up -d` (this re-creates the containers; restarting them from Docker Desktop does **not** re-read `.env`).
- After editing it in dev mode: stop and start `npm run dev` (and the worker).
- The server prints what it is using when it starts:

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

### Email (confirming new accounts, password reset, handoff notifications)

Any SMTP server works. Without SMTP settings, emails are printed to the server log (so sign-up and "forgot password" are still testable: the confirmation and reset links appear in `docker compose logs web`).

A new account can't be used until its owner opens the confirmation link (valid 24 hours). Signing in before that sends a fresh link. Signing up with an address that already has an account changes nothing and emails the owner instead, and opening a password-reset link also confirms the address. Accounts created before this version start unconfirmed: their next sign-in sends them a link.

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

### Sign in with Google and GitHub (optional)

A button appears on the sign-in and sign-up pages once both values of a provider are in `.env`. Register these callback addresses with the provider:

```
http://localhost:3000/api/auth/callback/google
http://localhost:3000/api/auth/callback/github
```

- **Google:** https://console.cloud.google.com/apis/credentials → **Create credentials → OAuth client ID**, type **Web application**. Authorized JavaScript origin `http://localhost:3000`, redirect URI the Google address above. Put the client id and secret in `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
- **GitHub:** https://github.com/settings/developers → **New OAuth App**. Homepage `http://localhost:3000`, callback the GitHub address above. Put the client id and a generated secret in `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`.

Restart after changing them. Google and GitHub vouch for the email address, so those accounts skip the confirmation link. Continuing with Google or GitHub with the address of an existing account opens that account, once its address is confirmed.

### Plans and limits

A plan belongs to an account and covers every chatbot that account owns. A chatbot runs on its owner's plan: an admin or agent who helps with someone else's chatbot uses that person's limits, never their own.

| | Free | Pro — $29/month |
| --- | --- | --- |
| Chatbots you own | 2 | Unlimited |
| Sources, all chatbots together | 25 | 500 |
| Messages per month (widget, API and playground) | 500 | 10,000 |
| Managers besides you (each counted once) | 2 | Unlimited |

The numbers live in `web/src/lib/plans.ts` (`null` means no limit). When a limit is reached the action is refused. The owner is told which limit of their plan was reached; the other managers only learn that the chatbot can't take more right now, never the owner's plan; website visitors only see that it can't answer right now.

### Stripe (test mode — free)

The Stripe **test secret key** is the only thing needed to try the whole payment flow. Nothing is really charged.

1. Copy the test secret key (`sk_test_…`) from https://dashboard.stripe.com/test/apikeys into `.env` and restart:

```bash
STRIPE_SECRET_KEY=sk_test_...
```

2. Open the profile menu → **Your account** → **Billing**. **Add card** opens Stripe's page for a card: use `4242 4242 4242 4242`, any future date, any CVC. Back in Wisp the card is shown under **Payment card** (Wisp only ever sees its brand, last four digits and expiry).
3. **Change plan** opens the Plans page. With a card saved, **Pay $29** charges it straight away without leaving Wisp; without one, **Go to payment** goes to Stripe Checkout, and that card is saved for the monthly payments. Either way the account is Pro at once, for every chatbot it owns; the $29/month price is created in your Stripe account on first use. If the bank declines the saved card (or wants to confirm the payment), Wisp offers Stripe's page instead.
4. Billing now shows the next payment date and the invoices; **Replace** swaps the card the renewals use. **Switch to Free** on the Plans page stops the payments at the end of the paid month (**Keep Pro** undoes it).

Without a Stripe key, the Plans page explains how to connect it. `BILLING_DEMO=true` instead switches plans instantly without any payment (a demo Pro plan goes back to Free once demo billing is turned off).

Optional: `STRIPE_PRICE_PRO=price_…` to use a price of your own (required with a live key), and `STRIPE_WEBHOOK_SECRET` with `stripe listen --forward-to localhost:3000/api/billing/webhook` ([Stripe CLI](https://docs.stripe.com/stripe-cli)) to receive renewals and failed payments while running locally.

In production, add `https://your-domain/api/billing/webhook` as a webhook endpoint in the dashboard with the events `checkout.session.completed` (payments and saved cards), `customer.subscription.created/updated/deleted` and `invoice.payment_failed`.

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
| `GOOGLE_CLIENT_ID` `GOOGLE_CLIENT_SECRET` `GITHUB_CLIENT_ID` `GITHUB_CLIENT_SECRET` | — | "Continue with Google / GitHub" |
| `STRIPE_SECRET_KEY` `STRIPE_PRICE_PRO` `STRIPE_WEBHOOK_SECRET` | — | Stripe Billing (the secret key alone is enough in test mode) |
| `BILLING_DEMO` | `false` | `true` switches plans instantly without payment while no Stripe key is set |
| `OPENAI_BASE_URL` / `ANTHROPIC_BASE_URL` | — | Proxies or OpenAI-compatible servers (Ollama, LM Studio) |
| `WORKER_APP_URL` | `http://web:3000` | Where a dockerised worker reaches the app |
| `WORKER_CONCURRENCY`, `EMBED_CONCURRENCY`, `EMBED_BATCH_SIZE` | 2, 4, 32 | Worker tuning |
| `DB_POOL_MAX`, `UPLOAD_DIR` | 10, `./data/uploads` | App tuning; uploaded PDFs and profile pictures live in `UPLOAD_DIR` |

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

`GET /api/v1/conversations/:id?after=<ISO>` returns status and messages, each assistant message with its `citations` (the widget uses it to receive agent replies and to restore a conversation); `GET /api/v1/bot` returns how the chatbot looks and greets (name, picture or face, colour, greeting). Full reference at `/docs`.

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

Add the two fixtures from `evals/fixtures/` to a chatbot first (the key is its public key, on its **Widget** page). Latest run in **mock mode** (hashing embeddings, extractive answers):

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
  src/app/                routes: landing, (auth) incl. invite/[token], app/(home) all chatbots,
                          app/[chatbot]/* one chatbot's pages, app/plans, api/*, demo, docs
  src/app/globals.css     design tokens, all computed from one colour (--paint) for light and dark; wallpaper.svg the doodles
  src/app/fonts/          bundled typefaces (Rubik, Literata) and their licence; loaded in src/app/fonts.ts
  src/components/ui/      Button, Input, Modal, Toast, Card, Badge, EmptyState, Segmented, CodeBlock, ThemeToggle, Knot, ThreadLink, LocalTime
  src/components/app/sidebar.tsx  the menu: all chatbots, the open one with its pages; it also paints the dashboard
  src/components/app/way.tsx    links that light up at the click, before the page is there
  src/components/app/panes.tsx  how a page lies on the wallpaper: scrolling cards, or panes as tall as the window
  src/components/site-shell.tsx  the public pages: the same wallpaper and menu panel (site-panel.tsx)
  src/components/app/     the dashboard: chatbot-card + new-chatbot, inbox-list + conversation-view, source-list + source-detail, forms…
  src/lib/chatbots.ts     chatbot lookup + authorization (requireChatbot, authorize), creating and deleting
  src/lib/permissions.ts  roles (owner · admin · agent), what each may do, a chatbot's pages
  src/lib/managers.ts     managers, invite links (create, accept atomically), the owner's limit on managers
  src/lib/faces.ts        the faces of chatbots without a picture, shared with the widget
  src/lib/overview.ts     what the home page says about each chatbot
  src/lib/knowledge.ts    the sources with their citation counts; inbox.ts the conversations with their last message
  src/lib/passage.ts      which sentence of a passage an answer rests on, and the excerpt worth showing
  src/lib/ai/             embedding.ts · retrieval.ts (pgvector) · llm.ts (providers + mock) · chat.ts (SSE pipeline)
  src/lib/plans.ts        Free / Pro: prices and limits
  src/lib/billing.ts      account plans, usage and limits, the saved card, Stripe checkout/webhook sync, plan changes
  src/components/app/account-dialog.tsx  the Account settings popup; popup-address.ts keeps popups in the address
  src/components/plan-cards.tsx  both plans side by side, on the landing page and the Plans page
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
- Invitations by email next to links, and an audit log of who changed what
- Private Google Drive / Notion sources through OAuth
- LLM-graded evals and a cost-per-answer report

## License

MIT
