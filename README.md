# Wisp

A support chatbot that answers from a company's own documents, shows the source of every answer, and brings in a person when it should.

Upload PDFs, add web pages or paste text. Wisp reads them, answers questions from what they say, and goes on any website with one line of code. Conversations that need a person land in an inbox, where the team takes over.

Built with Next.js, TypeScript, Go and PostgreSQL (pgvector).

![The landing page: every answer shows its source](docs/screenshots/landing.png)

| Playground: the answer, tied to the passage it came from | The chat on a customer's website |
| --- | --- |
| ![An answer in the playground, with a line to the passage in the PDF](docs/screenshots/playground.png) | ![The chat open in the corner of a made-up help center](docs/screenshots/widget.png) |
| **Inbox: a person has taken over (dark mode)** | **Knowledge base: how often each document is cited** |
| ![A conversation in the inbox, with a reply from the team](docs/screenshots/inbox-dark.png) | ![The knowledge base, with one document open](docs/screenshots/knowledge-base.png) |

![The home page: three chatbots, each with who is waiting and what was asked lately](docs/screenshots/chatbots.png)

## What it does

- **Answers with citations.** Every answer comes from the passages closest to the question, and links to them with the document and page. When the documents don't say, the bot says so instead of guessing.
- **A playground for checking it.** It shows what was found for each question, what was used, and the exact sentences an answer rests on.
- **Hands over to a person.** The bot can call for help, or the visitor can ask for it. The conversation goes to the top of the inbox, the team gets an email, and the bot stays silent while a person is answering.
- **One line on any website.** A 20 KB widget without a framework, isolated from the page's own styles, in light and dark, in the chatbot's colour.
- **Several chatbots per account**, each with its own name, face, colour, documents, inbox and address.
- **Teams.** Invite links and three roles (owner, admin, agent), checked on every action.
- **Plans and payments.** Free and Pro plans with enforced limits, paid through Stripe, with a saved card and invoices.
- **A public API** that streams answers, with hashed keys and a list of allowed websites.
- **Works without any API key.** A built-in mock mode runs every part of the app, so it can be tried and tested for free.

## How it is built

```
               ┌──────────────── Next.js 16 (App Router, TypeScript) ────────────────┐
 Browser ────► │  dashboard · public API (/api/v1) · job API (/api/internal)         │
 Widget  ────► │  Better Auth · Drizzle · Vercel AI SDK · Stripe · SMTP              │
               └───────────┬────────────────────────────────────┬────────────────────┘
                           │ SQL                                │ HTTPS + shared secret
               ┌───────────▼──────────────┐      ┌──────────────▼────────────────────┐
               │ PostgreSQL 17 + pgvector │      │ Go worker (standard library only) │
               │ chatbots · sources       │      │ take a job → download → extract   │
               │ ingest_jobs (the queue)  │      │ → chunk → embed → report          │
               │ chunks (vectors, HNSW)   │      │ /healthz · /metrics (Prometheus)  │
               │ conversations · messages │      └───────────────────────────────────┘
               └──────────────────────────┘
```

The worker never talks to the database. It leases jobs from the app over HTTP, so workers can run anywhere with only a URL and a secret. [DECISIONS.md](DECISIONS.md) has the reasoning behind this and the other choices.

## Quick start

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/Jupyyter/Wisp.git
cd Wisp
cp .env.example .env
docker compose up --build -d    # database, web app and worker
docker compose logs -f web      # shows the active configuration, and the emails until SMTP is set up
```

1. Open <http://localhost:3000> and create an account. The confirmation link is in the log above.
2. Make a chatbot and add documents under **Knowledge base**.
3. Ask a question in the **Playground**.
4. Open **Widget → Try it on the demo page** to see the chat on a stand-in customer website.

## Configuration

Everything lives in one `.env` file, next to `docker-compose.yml`. Nothing in it is needed to try the app. After editing it, run `docker compose up -d` again.

| What | Settings | Details |
| --- | --- | --- |
| Answers written by a real model | `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` | [AI model](docs/guide.md#ai-model) |
| Search by meaning, not only by words | `EMBEDDING_PROVIDER=openai` | [AI model](docs/guide.md#ai-model) |
| Email | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`… | [Email](docs/guide.md#email) |
| Sign in with Google and GitHub | `GOOGLE_CLIENT_ID`, `GITHUB_CLIENT_ID`… | [Sign in with Google and GitHub](docs/guide.md#sign-in-with-google-and-github) |
| Stripe | `STRIPE_SECRET_KEY` (a free test key) | [Stripe](docs/guide.md#stripe) |

[Every variable](docs/guide.md#all-variables) and [running it without Docker](docs/guide.md#development-setup) are in the guide.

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

The full reference is at `/docs` in the running app.

## Tests and evals

```bash
cd services/worker && go test ./...        # the worker, end to end
cd web && npm run typecheck && npm run lint && npm run build
node evals/run.mjs --url http://localhost:3000 --key wsp_pk_...
```

The last one asks nine questions about the sample documents in `evals/fixtures/` and scores the answers. Even in mock mode, with no AI model at all, the right document is found for 7 of the 7 questions that have an answer, and a person is called in exactly when needed, 9 times out of 9. [All the figures](docs/guide.md#evals) are in the guide.

## License

MIT
