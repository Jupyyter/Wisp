# Decisions

Short notes on the non-obvious choices, in the order they came up. "Why X and not Y" — the stuff that gets asked on a screening call.

## Go worker talks HTTP to the app, not SQL to the database

The worker leases jobs from `POST /api/internal/jobs/next`, downloads files from the app, and posts results back. The app does the `FOR UPDATE SKIP LOCKED` lease and owns the schema.

- One owner for the schema and migrations (the Next.js app). The worker cannot drift.
- Workers need only an URL and a secret, so they can run on another machine, a cheap VPS or a laptop, and scale horizontally without database credentials.
- The worker is **stdlib only**: no pgx, no driver versions, trivial to build anywhere (`CGO_ENABLED=0 go build`).
- Cost: one extra hop and a JSON payload with the vectors (a 300-page PDF ≈ 2–3 MB). Acceptable; batching keeps it to one request per job.

Alternative considered: worker with `pgx` writing directly. Faster per chunk, but two schema owners and credentials everywhere.

## Postgres + pgvector instead of a dedicated vector database

Everything (tenants, auth, jobs, vectors, conversations) lives in one database with one backup story and transactional writes (delete old chunks + insert new ones + flip status atomically). pgvector's HNSW index with cosine ops is plenty at this scale; filtered queries by `workspace_id` stay correct because the filter is in the SQL, not applied after the fact. Pinecone/Qdrant would add an external system for no gain until millions of chunks.

## Postgres-backed job queue instead of Redis/BullMQ

`ingest_jobs` + `SELECT … FOR UPDATE SKIP LOCKED` gives exactly-once leasing, visibility timeouts (`lease_expires_at` + heartbeats), retries with exponential backoff and a dead-letter state (`failed`) with zero extra infrastructure. Redis would be the right call once job volume is high or jobs need sub-second latency; neither applies to document ingestion.

## node-postgres (`pg`) driver

Started with `postgres.js` v4. Its unnamed-statement protocol path misbehaved against the Postgres-compatible test database used in CI-less environments; `pg` is the de-facto standard, works everywhere (including PgBouncer transaction pooling) and Drizzle supports it first-class. Pool size is configurable via `DB_POOL_MAX`.

## Better Auth for sessions, hand-rolled projects

Better Auth gives email/password, secure cookies and session rotation. Projects (the `workspaces` table), memberships and invites are plain tables rather than the organization plugin, so the tenancy model stays simple and fully visible in `schema.ts`. Nothing is created at sign-up any more: someone who arrives through an invite link joins that project, everyone else names their first project on `/app/new`. That way an invited agent doesn't end up owning an empty project they never wanted.

## Projects live in the URL, not in a cookie

Every dashboard page is `/app/<project>/…`. The alternative, a "current project" cookie, is less work but wrong in practice: two tabs on two projects would act on whichever was opened last, and a link in a handoff email couldn't say which project it belongs to. With the project in the address, links are shareable, tabs are independent, and every page resolves "is this person a member here, and with which role" from the URL (`requireProject`). A cookie is still set by `proxy.ts`, but only to remember where `/app` should open next time. Server actions and route handlers never trust the page they came from: each one receives the project's id and calls `authorize(projectId, permission)`.

Old addresses (`/app/conversations/<id>`, `/app/sources`…) are forwarded by `proxy.ts` into the current project, and `/app/account` and `/app/billing` open the account popup on the matching tab, so links in older emails keep working.

## Invite links instead of email invitations

A link with a role, an expiry (1, 7 or 30 days) and a number of uses (one person, 5, 25, unlimited) covers the real cases — "send this to the new agent", "drop it in the team chat for the afternoon" — without depending on email delivery, and it works the same for people with and without an account: the public `/invite/<token>` page explains which project and role it is, and sign-up / sign-in come straight back to it (the `next` parameter survives the email confirmation). Accepting runs in one transaction with the invite row locked (`SELECT … FOR UPDATE`), so a single-use link can't be used twice by two people at the same moment, and the owner's team-member limit is checked inside the same transaction. Tokens are stored in plain text on purpose: admins need to copy an active link again; turning a link off is one click.

## Three roles, one permission table

`owner` (deleting the project, and the project runs on their plan; exactly one, moved by transferring ownership), `admin` (knowledge base, assistant, widget, API keys, members) and `agent` (inbox and playground, knowledge base read-only). `lib/permissions.ts` maps permissions to roles and is shared by the server and the interface: the server enforces it in every action and route, the interface uses the same function to hide what a role can't use (agents see Settings → General and Members only, and the knowledge base without checkboxes). Billing is not a project permission at all: a plan belongs to an account (next section). Changing the project's name and picture needs `project.rename` (owners and admins).

## A plan belongs to an account, and the owner pays

A subscription is paid by a person, and a project with several people in it has exactly one person who is responsible for it: its owner. So the plan columns moved from `workspaces` to `billing_accounts` (one row per user, written on first use; no row means Free), and every limit counts what all of a person's *owned* projects use together: projects, sources, messages this month, and the people in them besides the owner (someone in two of your projects takes one place, not two). An admin or agent working in someone else's project draws on that owner's limits, never on their own, A plan is private to the person who pays for it. Only they see it (next to their name in the menu, in Account settings); the members list and the projects page say nothing about it, and limit messages are worded per reader: the owner reads "Your Free plan allows 25 sources…", everyone else "This project can't take more sources right now", without the plan or its numbers, and website visitors a neutral "try again later". Transferring ownership checks that the new owner has room for one more project, again without naming their plan. The migration moved each paid project's subscription to its owner.

The limits themselves are plain numbers in `lib/plans.ts` (Free: 2 projects, 25 sources, 500 messages a month, 2 team members; Pro: no limit on projects or team members, 500 sources, 10,000 messages; `null` means no limit), and usage is counted from the existing tables when it is needed, so there is no counter to drift.

## Account settings in a popup, not a page

Profile, Billing and Usage belong to the person, not to the project on screen, and they are visited briefly. A popup over the current page keeps your place instead of navigating away and back. It is one component mounted once under `/app`, opened from the profile menu (Your account, Usage) or by a `?account=profile|billing|usage` link — how Stripe sends people back after Checkout and after saving a card, and where old `/app/account` and `/app/billing` links land. While it is open everything else on the page is `inert` (no focus, clicks or scrolling behind it) and blurred; Escape, the close button or a click outside closes it. On a phone it becomes a full-screen sheet. Its figures come from one `GET /api/account` each time it opens (never what it held the last time), so ordinary page loads never wait for Stripe.

The profile tab starts with the person exactly as the rest of a team sees them — the same row as on the members page: picture, username, email — so there is one picture to edit and it is the real one. A click on the picture (a pencil appears on hover) offers to change or remove it; the username has its own field below and the card follows as soon as it is saved. A project's General page works the same way for the project's picture and name.

## Plans on a page of their own, paid with a saved card

Billing in the popup stays short: the plan, what it costs a month, when the next payment is, the card, the invoices. Choosing a plan needs room to explain what each one gives, so **Change plan** opens the Plans page (`/app/plans`). The card is entered on Stripe's own page (Checkout in setup mode) and stays with Stripe; Wisp keeps no card data and asks Stripe for the brand and last four digits when it shows them. With a card saved, Pro is bought without leaving Wisp: the subscription is created with that card as its payment method and `payment_behavior: error_if_incomplete`, so a declined card or a bank that wants 3-D Secure creates nothing, and Wisp offers Stripe Checkout (which handles both) instead. An idempotency key per account, card and minute stops a double click from starting two subscriptions. Replacing the card also moves the running subscription onto it and detaches the old one; while Pro renews the card can be replaced but not removed.

## The menu shows the project you're in, not a list

The top of the menu is the project itself — its picture and name, as plain text — with an arrow that goes all the way back to the projects page. Switching projects happens there, where each project shows what is waiting in it, instead of in a dropdown that hid the same information. The Wisp logo above it is decoration, not a link.

## The stage always fits the window

The dashboard is a picture frame: the outer element is exactly the height of the window (`h-dvh`), the rail runs its full height, and only the page inside the stage (`#stage`) scrolls. The frame therefore never scrolls away on long pages, and long lists keep their header in view. Pages that are a tool rather than a document (the playground, a conversation) fill the stage instead of growing past it.

## Mock providers are first-class, not a test double

`EMBEDDING_PROVIDER=mock` is a deterministic hashing-trick embedding (FNV-1a buckets, bigrams, stopword removal, L2-normalised). `AI_PROVIDER=mock` is an extractive answerer with an abstention threshold. Both are implemented identically in TypeScript and Go, with a cross-language fixture test. Result: the full product — ingestion, retrieval, citations, handoff, widget, evals — runs with no API keys, no network and no cost, and the evals show exactly where real embeddings are better.

## Custom SSE protocol instead of the AI SDK's UI message stream

The widget is framework-free and the dashboard needs citations before the first token. A tiny event vocabulary (`meta`, `citations`, `delta`, `handoff`, `done`, `error`) is easier to consume from vanilla JS, curl, or any backend than the SDK's React-oriented stream, and keeps the API stable if the SDK changes.

## Human handoff = conversation state, not a special message

`conversations.status` is `open | handoff | closed`. While `handoff`, the chat pipeline persists the user's message and emits `handoff` + `done` without calling the model. Agent replies are messages with `role = agent`; the widget polls `GET /api/v1/conversations/:id?after=` every few seconds. Polling is deliberate: it works through every proxy and CDN, needs no sticky sessions, and the load is trivial. WebSockets can replace it later without touching the data model.

## Chunking: characters, paragraphs and page boundaries

~1800 characters with ~200 overlap, never crossing a page boundary. Characters instead of tokens keeps the worker free of tokenizer dependencies (≈4 chars/token is close enough for sizing). Page boundaries make citations say "page 2" truthfully. Oversized paragraphs are split on sentence boundaries, then hard-split.

## Widget in Shadow DOM, not an iframe

Shadow DOM isolates styles both ways, loads in one request, and can read `localStorage` for the visitor id and conversation id on the host origin. It can also follow the host page's theme (`data-theme="auto"`), which an iframe cannot see. An iframe would isolate scripts too, but at the cost of a second document and postMessage plumbing. The widget bundle is 17 KB and has no dependencies.

## Next.js 16 Cache Components

Everything that depends on the session streams in behind `<Suspense>`: the navigation rail (the project, handoff badge, account menu) is one Suspense island — the project layout passes its `params` promise into it instead of awaiting it, so the layout itself stays static — and **every dashboard route has its own `loading.tsx`**. One boundary at the layout level is enough for the first load but not for navigations between sibling routes — Next's dev-time validation flags those as blocking — so each page brings its own skeleton and navigations are instant. `proxy.ts` does an optimistic cookie check so unauthenticated users never see the shell.

## Billing: Stripe Checkout + webhooks, plan state lives in the database

Card entry and Checkout are hosted by Stripe (no card data touches the app). The webhook is the single source of truth: every subscription event re-syncs `plan`, `subscription_status` and `current_period_end` from Stripe's payload onto the paying account (found by the user id in the subscription's metadata, else by its Stripe customer), so handlers are idempotent and replay-safe. Limits (projects, sources, messages per month, team members) are computed from existing tables instead of a counter table — no drift, and the Usage tab is a handful of aggregate queries.

## Optimistic auth in `proxy.ts` only redirects one way

An early version also bounced `/login` → `/app` when a session cookie existed. A cookie that exists but is invalid (database reset, expired session) then loops: `/login` → `/app` → `requireUser` → `/login` … Proxy now only guards `/app/*`; validity is decided where the database is.

## One `.env` at the repository root

Docker Compose and `npm run dev` used to read different files (`./.env` vs `web/.env`), which made "I set the key but the app still says mock" a real failure mode. Now there is one file: Compose passes it to the containers with `env_file`, the npm scripts go through `scripts/with-env.mjs`, and the Go worker loads it too. Real environment variables win over the file, and the server logs the effective configuration at startup with warnings (key missing, unknown provider, a key that is being ignored).

`AI_PROVIDER` defaults to *auto* — the provider you have a key for — so adding a key is enough. `EMBEDDING_PROVIDER` is deliberately **not** auto: switching it changes the vector space. Each source records the embedding space it was indexed in; retrieval skips sources from another space and the UI flags them "Re-index needed" instead of silently returning garbage similarities.

## Semantic design tokens instead of `dark:` variants

Every colour is a CSS variable defined twice (light, dark) in `globals.css` and exposed as Tailwind classes (`bg-surface`, `text-fg-2`, `border-line`, `bg-brand`, `text-danger-text`…). Components never use raw palette classes, so dark mode needs no per-component work and the look stays consistent across marketing pages, dashboard, docs, emails and widget. The theme is applied by an inline script before first paint (`data-theme` on `<html>`), and stored in `localStorage`. There are two themes, light and dark, and no "system" option: on a first visit the device's preference picks the starting theme and it is saved, so the site only changes when the visitor changes it.

## Colour by speaker, and one thread

The palette has roles instead of decoration: **iris** is the assistant and anything Wisp does on its own, **ember** is a person (handoffs, agent replies, the reply button), and the **frame** is the surface the product sits on (lavender in the light theme, night in the dark one, so the whole site is one theme). The same thin line with ring knots is used in exactly three places, each of which encodes a link: a citation tied to its passage, the steps of a sequence, and who holds a conversation. Because "which passages did the answer actually use" is the question the product exists to answer, the playground, the inbox and the widget all derive it the same way: the `[n]` markers in the answer, matched against the retrieved passages in order. One helper (`citedNumbers` in `lib/markdown-lite.ts`, next to the renderer that draws the rings) does it for all three, and it also reads the grouped form `[1, 2]` that some models write. Quoted passages are set in a serif (Literata) so "what your documents say" never looks like "what the bot says". Fonts are files in the repository, loaded with `next/font/local`: no request to a font service, at build time or in the browser.

## Timestamps are formatted after hydration

The server (UTC in Docker) does not know the browser's time zone. Formatting a date inside a client component therefore rendered one string on the server and another in the browser, React threw the server HTML for that subtree away and rendered it again, and text typed before that finished (an agent's reply) could be lost. `<LocalTime>` renders in UTC on the server and during hydration — identical on both sides — and switches to the reader's zone right after.

## Billing modes: Stripe, demo, off

With Stripe keys: the saved card or Checkout for upgrades, `cancel_at_period_end` for downgrades (the customer keeps what they paid for; choosing Pro again before the period ends simply resumes), invoices listed from Stripe, and the webhook as the only writer of subscription state. Without keys the same Plans page switches plans instantly and says so ("Demo billing — nothing is charged"), which keeps the feature demonstrable on a portfolio deployment; `BILLING_DEMO=false` turns that off.

## Email over SMTP with a console fallback

`nodemailer` + five SMTP variables covers Gmail app passwords and every transactional provider without vendor lock-in. When SMTP is not configured the message is printed to the server log, so password reset stays testable in development. Reset responses are identical for known and unknown addresses (no account enumeration), links are single-use and expire in 60 minutes, and all sessions are revoked after a reset.

## Errors: specific for the owner, neutral for visitors

Provider failures are translated into what to fix ("Anthropic rejected the API key… check ANTHROPIC_API_KEY") and shown in the playground. The widget and public API only ever say the assistant is temporarily unavailable; configuration details stay in the server log.

## Not done on purpose (yet)

Telegram, hybrid search, OCR, invitations by email, private Google Drive sources, LLM-graded evals.