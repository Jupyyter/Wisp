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

Everything (tenants, auth, jobs, vectors, conversations) lives in one database with one backup story and transactional writes (delete old chunks + insert new ones + flip status atomically). pgvector's HNSW index with cosine ops is plenty at this scale; filtered queries by `chatbot_id` stay correct because the filter is in the SQL, not applied after the fact. Pinecone/Qdrant would add an external system for no gain until millions of chunks.

## Postgres-backed job queue instead of Redis/BullMQ

`ingest_jobs` + `SELECT … FOR UPDATE SKIP LOCKED` gives exactly-once leasing, visibility timeouts (`lease_expires_at` + heartbeats), retries with exponential backoff and a dead-letter state (`failed`) with zero extra infrastructure. Redis would be the right call once job volume is high or jobs need sub-second latency; neither applies to document ingestion.

## node-postgres (`pg`) driver

Started with `postgres.js` v4. Its unnamed-statement protocol path misbehaved against the Postgres-compatible test database used in CI-less environments; `pg` is the de-facto standard, works everywhere (including PgBouncer transaction pooling) and Drizzle supports it first-class. Pool size is configurable via `DB_POOL_MAX`.

## Better Auth for sessions, hand-rolled tenancy

Better Auth gives email/password, secure cookies and session rotation. Chatbots, their managers and invites are plain tables rather than the organization plugin, so the tenancy model stays simple and fully visible in `schema.ts`. Nothing is created at sign-up: someone who arrives through an invite link manages that chatbot, everyone else makes their first one on the home page. That way an invited agent doesn't end up owning an empty chatbot they never wanted.

## A chatbot is one thing, not a project with an assistant in it

Until December 2026 an account had projects, and each project had an assistant. That was two names, two pictures and two places to change them for what everybody thought of as one thing, and the word "project" told a new user nothing. Now an account simply has chatbots. A chatbot is one row (`chatbots`): its name and picture are the ones its customers see at the top of the chat, and everything else (sources, conversations, API keys, managers, invites) hangs off its id. The page that held the project's name and picture ("General") is gone; both are on the Assistant page, next to the greeting and the instructions they belong with, and so is deleting it.

The migration (`0006_chatbots.sql`) renames tables, columns, indexes and constraints instead of copying rows, merges `bots` into `workspaces`, and drops `bots`. Ids, addresses, widget keys, API keys and invite links stay the same, so a snippet that is already on a website keeps working. Where a project and its assistant had different names, the assistant's wins, because customers already know it, unless it was still called "Assistant" or another assistant has the same name.

## Chatbots live in the URL, not in a cookie

Every page of a chatbot is `/app/<chatbot>/…`. The alternative, a "current chatbot" cookie, is less work but wrong in practice: two tabs on two chatbots would act on whichever was opened last, and a link in a handoff email couldn't say which one it belongs to. With the chatbot in the address, links are shareable, tabs are independent, and every page resolves "does this person manage it, and with which role" from the URL (`requireChatbot`). Server actions and route handlers never trust the page they came from: each one receives the chatbot's id and calls `authorize(chatbotId, permission)`.

There is one kind of link that can't know: "create a key on the chatbot's API page" in the public API docs. It points at `/app?to=api`, which opens that page of the chatbot used last. The menu writes that one down in a cookie when a chatbot is really on screen. Doing it in `proxy.ts` looked simpler, but Next.js prefetches links, and every chatbot on the home page would have counted as opened.

Old addresses (`/app/projects`, `/app/<project>/settings/members`, `/app/conversations/<id>`…) are forwarded by `proxy.ts`, so links in older emails keep working.

## Invite links instead of email invitations

A link with a role, an expiry (1, 7 or 30 days) and a number of uses (one person, 5, 25, unlimited) covers the real cases — "send this to the new agent", "drop it in the team chat for the afternoon" — without depending on email delivery, and it works the same for people with and without an account: the public `/invite/<token>` page shows which chatbot and role it is for, and sign-up / sign-in come straight back to it (the `next` parameter survives the email confirmation). Accepting runs in one transaction with the invite row locked (`SELECT … FOR UPDATE`), so a single-use link can't be used twice by two people at the same moment, and the owner's limit on managers is checked inside the same transaction. Tokens are stored in plain text on purpose: admins need to copy an active link again; turning a link off is one click.

## Three roles, one permission table

`owner` (deleting the chatbot, which runs on their plan; exactly one, moved by transferring ownership), `admin` (knowledge base, assistant, widget, API keys, managers) and `agent` (inbox and playground, knowledge base read-only). `lib/permissions.ts` maps permissions to roles and is shared by the server and the interface: the server enforces it in every action and route, the interface uses the same function to hide what a role can't use (an agent's menu has Inbox, Knowledge base, Playground and Managers). Billing is not a permission at all: a plan belongs to an account (next section).

## A plan belongs to an account, and the owner pays

A subscription is paid by a person, and a chatbot that several people manage has exactly one person who is responsible for it: its owner. So the plan is in `billing_accounts` (one row per user, written on first use; no row means Free), and every limit counts what all of a person's *owned* chatbots use together: chatbots, sources, messages this month, and the people who manage them besides the owner (someone who manages two of your chatbots takes one place, not two). An admin or agent who helps with someone else's chatbot draws on that owner's limits, never on their own. A plan is private to the person who pays for it. Only they see it (next to their name in the menu, in Account settings); the Managers page says nothing about it, and limit messages are worded per reader: the owner reads "Your Free plan allows 25 sources…", everyone else "This chatbot can't take more sources right now", without the plan or its numbers, and website visitors a neutral "try again later". Transferring ownership checks that the new owner has room for one more chatbot, again without naming their plan.

The limits themselves are plain numbers in `lib/plans.ts` (Free: 2 chatbots, 25 sources, 500 messages a month, 2 managers; Pro: no limit on chatbots or managers, 500 sources, 10,000 messages; `null` means no limit), and usage is counted from the existing tables when it is needed, so there is no counter to drift.

## Account settings in a popup, not a page

Profile, Billing and Usage belong to the person, not to the chatbot on screen, and they are visited briefly. A popup over the current page keeps your place instead of navigating away and back. It is one component mounted once under `/app`, and **which tab is open lives in the address** (`?account=profile|billing|usage`). The first version kept it in component state, so going from Billing to the Plans page and pressing Back returned to the page without the popup. Now opening it adds a history entry (`history.pushState`, which Next.js keeps in step with `useSearchParams` without a trip to the server), changing tabs replaces that entry, and closing steps back over it (or, when a link opened the popup, just removes the parameter). Back, Forward, reload and links all work without special cases: Stripe sends people back to `?account=billing` after Checkout and after saving a card, and old `/app/account` and `/app/billing` links land there. What Stripe reports (`&checkout=success`) is shown once and dropped from the address. "New chatbot" on the home page is a popup of the same kind (`?new=chatbot`), and both use the few lines in `popup-address.ts`. While one is open everything else on the page is `inert` (no focus, clicks or scrolling behind it) and blurred; Escape, the close button or a click outside closes it. On a phone the account popup becomes a full-screen sheet. Its figures come from one `GET /api/account` each time it opens (never what it held the last time), so ordinary page loads never wait for Stripe.

The profile tab starts with the person exactly as other managers see them — the same row as on the Managers page: picture, username, email — so there is one picture to edit and it is the real one. A click on the picture (a pencil appears on hover) offers to change or remove it; the username has its own field below and the card follows as soon as it is saved. A chatbot's picture on the Assistant page works the same way.

## Plans on a page of their own, paid with a saved card

Billing in the popup stays short: the plan, what it costs a month, when the next payment is, the card, the invoices. Choosing a plan needs room to explain what each one gives, so **Change plan** opens the Plans page (`/app/plans`). The card is entered on Stripe's own page (Checkout in setup mode) and stays with Stripe; Wisp keeps no card data and asks Stripe for the brand and last four digits when it shows them. With a card saved, Pro is bought without leaving Wisp: the subscription is created with that card as its payment method and `payment_behavior: error_if_incomplete`, so a declined card or a bank that wants 3-D Secure creates nothing, and Wisp offers Stripe Checkout (which handles both) instead. An idempotency key per account, card and minute stops a double click from starting two subscriptions. Replacing the card also moves the running subscription onto it and detaches the old one; while Pro renews the card can be replaced but not removed.

## The menu is a tree on the left, and one branch is open

A tree of chatbots and their pages grows downwards, so it needs height and not width. That is why it is a panel on the left and never a bar across the top, where the pages of the open chatbot would have to hide in a second row or a dropdown. (On phones there is no left side to spare, and the pages go to the bottom of the screen, where the thumb is.)

At the root is **Chatbots**, the home page. Under it are all of them, each with its picture and the number of people waiting in it. The one that is open is a folder: first its daily pages (Inbox, Knowledge base, Playground), then, under a heading of their own, its **Settings** (Assistant, Widget, API, Managers). Clicking a chatbot opens its inbox. The Wisp logo above is decoration, not a link.

An earlier version listed only the open chatbot and put a hairline next to the current page. It was tidy and said too little: with grey on grey you had to look for where you are. Now the current page is the one light thing on a painted panel, and every other selection on the site follows the same rule: what is selected is *filled in* with the chatbot's colour (a conversation, a document, a filter, a tab), and where a fill would hide what is being chosen it gets a thick outline and a tick (a colour, a role, your plan). A tint or a thin line is never the only sign.

The menu is rendered once, in the layout of `/app`. Which chatbot and page are open is read from the address in the browser, so it changes at the click and not after a trip to the server.

## The home page lets the chatbots speak

A dashboard of tiles with numbers makes you read every tile to find the one that matters. Here each chatbot says the one thing worth knowing, in a speech bubble next to its face: that people are waiting (with the latest thing one of them wrote), what it was last asked, that it is still reading, or that it has nothing to answer from yet. Under it are its chats of the last 30 days, all drawn on one scale, so a busy chatbot looks busier than a quiet one. A chatbot without chats has no empty chart.

## The dashboard always fits the window

The dashboard is exactly the height of the window (`h-dvh`) and never scrolls as a whole: the menu stays, and only what is inside the page moves. Wallpaper shows around everything, also between the menu and the page, and on very wide windows menu and page stay together in the middle instead of drifting apart.

## Tools are panes, pages are cards

The inbox used to be a list that led to a page, and so did the knowledge base. Answering five people meant ten page loads, and on a wide screen each of those pages was a narrow column in a lot of nothing. Both are now one screen with two panes that scroll on their own: the list stays where it is while a conversation or a document opens beside it. The playground works the same way, with the chat on the left and what the assistant read on the right.

The list is the segment's `layout.tsx` and the open item is its `page.tsx`, so moving from one conversation to the next re-renders only the right pane, every item keeps an address of its own, and a deleted one shows its "gone" message without losing the list. Below 1024 px there is room for one pane: the list is the page, and an open item covers it. With nothing chosen, wide screens open the first item. When there is nothing to list yet, the list has the page to itself.

Panes are as tall as the window because their content is (a hundred conversations, a document, a chat). The home page, the settings and the plans are not, and stretching them over a whole screen only made them look empty. They are cards as tall as what is in them, lying on the wallpaper and scrolling together (`<Scroll>` next to `<Panes>` in `components/app/panes.tsx`).

## Mock providers are first-class, not a test double

`EMBEDDING_PROVIDER=mock` is a deterministic hashing-trick embedding (FNV-1a buckets, bigrams, stopword removal, L2-normalised). `AI_PROVIDER=mock` is an extractive answerer with an abstention threshold. Both are implemented identically in TypeScript and Go, with a cross-language fixture test. Result: the full product — ingestion, retrieval, citations, handoff, widget, evals — runs with no API keys, no network and no cost, and the evals show exactly where real embeddings are better.

## Custom SSE protocol instead of the AI SDK's UI message stream

The widget is framework-free and the dashboard needs citations before the first token. A tiny event vocabulary (`meta`, `citations`, `delta`, `handoff`, `done`, `error`) is easier to consume from vanilla JS, curl, or any backend than the SDK's React-oriented stream, and keeps the API stable if the SDK changes.

## Human handoff = conversation state, not a special message

`conversations.status` is `open | handoff | closed`. While `handoff`, the chat pipeline persists the user's message and emits `handoff` + `done` without calling the model. Agent replies are messages with `role = agent`; the widget polls `GET /api/v1/conversations/:id?after=` every few seconds. Polling is deliberate: it works through every proxy and CDN, needs no sticky sessions, and the load is trivial. WebSockets can replace it later without touching the data model.

## Chunking: characters, paragraphs and page boundaries

~1800 characters with ~200 overlap, never crossing a page boundary. Characters instead of tokens keeps the worker free of tokenizer dependencies (≈4 chars/token is close enough for sizing). Page boundaries make citations say "page 2" truthfully. Oversized paragraphs are split on sentence boundaries, then hard-split.

## Widget in Shadow DOM, not an iframe

Shadow DOM isolates styles both ways, loads in one request, and can read `localStorage` for the visitor id and conversation id on the host origin. It can also follow the host page's theme (`data-theme="auto"`), which an iframe cannot see. An iframe would isolate scripts too, but at the cost of a second document and postMessage plumbing. The widget bundle is 20 KB and has no dependencies.

The chat belongs to the page and not to the script tag that started it, so on a site that changes pages without loading them it stays where it is, which is what a customer's site usually wants. Our own demo page is the exception: it is part of the dashboard's app, and the chat used to follow you back into the dashboard until the browser was refreshed. So the widget can be taken off again. `window.wispWidget` holds the running chat's key and a `remove()` that ends its requests, timers and listeners and takes it out of the page; the demo page calls it when you leave. A second script tag with the same key does nothing, and one with another chatbot's key replaces the first chat.

## Next.js 16 Cache Components, without placeholders between pages

Everything that depends on the session streams in behind `<Suspense>`. Two boundaries in the layout of `/app`, one for the menu and one for the page, show while the dashboard is first opened, so the frame is there at once.

**Going from page to page shows no placeholder, on purpose.** Every route used to have a `loading.tsx` with grey boxes, which is the usual advice. It made every click feel slow: React keeps a placeholder on screen for at least 300 ms once it has appeared, so that it doesn't flicker, and our pages are ready long before that. Measured on one machine in a production build, a click took 310 to 640 ms with placeholders and 30 to 130 ms without. Without a boundary of its own, a navigation is a transition: the old page stays, and stays usable, until the new one is complete.

What makes that feel immediate is the answer to the click itself. `<WayLink>` (`components/app/way.tsx`) puts the address it leads to into an optimistic state before the router has it, and the menu and the lists read that: what was clicked lights up in the same frame, and the dashboard changes to the other chatbot's colour. Next's check for navigations that wait for data is therefore set to run on request only (`instantInsights` in `next.config.mjs`).

In development a page is compiled when it is first asked for, which can take a second or two. The menu asks for the open chatbot's other pages in the background, so that mostly happens before you click.

`proxy.ts` does an optimistic cookie check so unauthenticated users never see the dashboard.

## Billing: Stripe Checkout + webhooks, plan state lives in the database

Card entry and Checkout are hosted by Stripe (no card data touches the app). The webhook is the single source of truth: every subscription event re-syncs `plan`, `subscription_status` and `current_period_end` from Stripe's payload onto the paying account (found by the user id in the subscription's metadata, else by its Stripe customer), so handlers are idempotent and replay-safe. Limits (chatbots, sources, messages per month, managers) are computed from existing tables instead of a counter table — no drift, and the Usage tab is a handful of aggregate queries.

## Optimistic auth in `proxy.ts` only redirects one way

An early version also bounced `/login` → `/app` when a session cookie existed. A cookie that exists but is invalid (database reset, expired session) then loops: `/login` → `/app` → `requireUser` → `/login` … Proxy now only guards `/app/*`; validity is decided where the database is.

## The public pages know who is signed in

They used not to ask: their menu always said "Sign in", and whoever followed the link from their chatbot's API page to the API reference seemed to have been signed out. Now they ask the database (`currentPerson()` in `lib/person.ts`), and not only whether there is a cookie, for the reason above.

The pages are still prerendered. Only what depends on the person streams in: the foot of the menu, and where the "Create your chatbot" buttons lead. Until then the foot of the menu stays empty, so "Sign in" never shows to someone who is signed in. `/login` and `/signup` send such a person on, which can't loop, because `/app` asks the same question. If the database is down, everybody is a visitor and the pages stay up.

## One `.env` at the repository root

Docker Compose and `npm run dev` used to read different files (`./.env` vs `web/.env`), which made "I set the key but the app still says mock" a real failure mode. Now there is one file: Compose passes it to the containers with `env_file`, the npm scripts go through `scripts/with-env.mjs`, and the Go worker loads it too. Real environment variables win over the file, and the server logs the effective configuration at startup with warnings (key missing, unknown provider, a key that is being ignored).

`AI_PROVIDER` defaults to *auto* — the provider you have a key for — so adding a key is enough. `EMBEDDING_PROVIDER` is deliberately **not** auto: switching it changes the vector space. Each source records the embedding space it was indexed in; retrieval skips sources from another space and the UI flags them "Re-index needed" instead of silently returning garbage similarities.

## Semantic design tokens instead of `dark:` variants

Every colour is a CSS variable in `globals.css`, exposed as a Tailwind class (`bg-frame`, `bg-brand`, `text-fg-2`, `border-line`, `text-danger-text`…). Components never use raw palette classes, so dark mode needs no per-component work and the look stays consistent across marketing pages, dashboard, docs, emails and widget. The theme is applied by an inline script before first paint (`data-theme` on `<html>`), and stored in `localStorage`. There are two themes, light and dark, and no "system" option: on a first visit the device's preference picks the starting theme and it is saved, so the site only changes when the visitor changes it. With two options a menu is one click too many, so the sun/moon is a switch: it changes the attribute directly, with transitions off for that one frame, so every colour changes together instead of fading at its own speed.

The dark theme is its own set of values, not the light one turned around. Surfaces get lighter the closer they are to the reader (wallpaper, card, what lies on the card), each step visibly different from the one below it.

The two themes are balanced against each other. With the same paint on both, the menu stood out 8 : 1 from a light wallpaper and only 1.4 : 1 from a dark one, so light looked harsh and dark looked dull. What decides this is the distance between neighbouring areas, not the contrast of the text, so that distance is what was measured and evened out:

| | light, before | light, now | dark, before | dark, now |
| --- | --- | --- | --- | --- |
| Menu on the wallpaper | 8.2 | 4.7 | 1.4 | 2.5 |
| Painted card on the wallpaper | 5.1 | 4.1 | 2.3 | 3.3 |
| The chatbot's message in a chat | 5.5 | 4.5 | 2.2 | 3.0 |
| The customer's message in a chat | 1.2 | 1.2 | 1.1 | 1.7 |
| Card on the wallpaper | 1.3 | 1.3 | 1.2 | 1.4 |

The paint itself is nearly the same in both themes, and it can't get much lighter: the white text on it needs 4.5 : 1. So in dark the rest was moved instead, with a darker wallpaper and lighter cards. In light the cards are no longer pure white and the text no longer almost black (13 : 1 instead of 17 : 1).

Popups (dialogs, menus, notifications) are the top step: in the dark theme the `.popup` class gives everything inside them a lighter scale and an outline of at least 3:1, because a shadow can't show where a dark panel ends on a dimmed dark page. They all share one close button (`CloseButton` in `components/ui/modal.tsx`), filled so that it is easy to find.

## One colour per chatbot, yellow for people

A support dashboard for several chatbots has one question that comes before all others: *whose* customers am I talking to? So the colour of the dashboard answers it. Each chatbot already has a colour, the one its chat has on the website, and its pages are painted in it: menu, wallpaper, selections, what the chatbot says. The home page and everything about the account are in Wisp's blue.

All of it is computed from a single value, `--paint`, with relative colours: `--brand: oklch(from var(--paint) 0.525 min(c, 0.155) h)` takes hue and strength from the chatbot and fixes the lightness. Contrast depends almost only on lightness, so a pair of tokens that is readable for one colour is readable for all of them. That is checked in the browser with 113 colours from black to neon yellow in both themes: text has at least 4.5:1, outlines of inputs and the marks of a selection at least 3:1. An element with the class `room` and a `--paint` of its own is painted on its own, which is how each card on the home page has its chatbot's colour. Relative colours need Chrome 119, Firefox 128 or Safari 18, the last of which came out in September 2024. The first paint of a page already has the right colour, because the inline script that restores the theme also restores the colour of the chatbot opened last. Going to another chatbot changes the colour at once. Fading from one to the other looked nice and meant recomputing every colour on the page for 18 frames: on a slowed-down processor the next page appeared up to twice as late.

Two colours stay out of it. **Yellow is people**: whoever is waiting, replies from the team, the Reply button, also in the chat on the website. Because it is the same in every room, the one conversation that needs somebody stands out in a list of a hundred. Red is for what can't be undone.

"Which passages did the answer actually use" is the question the product exists to answer, so the playground, the inbox and the widget all derive it the same way: the `[n]` markers in the answer, matched against the retrieved passages in order. One helper (`citedNumbers` in `lib/markdown-lite.ts`, next to the renderer that draws the rings) does it for all three, and it also reads the grouped form `[1, 2]` that some models write. In the playground a line ties each citation to its passage. Quoted passages are set in a serif (Literata) so "what your documents say" never looks like "what the bot says". Fonts are files in the repository, loaded with `next/font/local`: no request to a font service, at build time or in the browser.

The wallpaper is one small SVG tile used as a mask, so the doodles take any colour too, and light and dark share the file.

## Pointing at the sentence, without asking a model

A passage is up to 1,800 characters, and "it's in there somewhere" is not much of a source. `lib/passage.ts` finds the sentences an answer rests on by comparing the words of the answer's sentence with those of the passage (word stems without the commonest English words, with figures counting double, because "30 days" is rarely a coincidence). The playground marks them, and the excerpt that the widget and the inbox show is cut around the sentence closest to the question instead of always being the first 240 characters. It costs nothing, gives the same result on the server and in the browser, and marks nothing when no sentence is close enough: a wrong mark would be worse than none. It is plain word overlap, so an answer that rephrases everything, or is in another language than the document, gets no marks.

## Every chatbot starts with a colour and a face of its own

New chatbots used to be told apart by an initial on a coloured tile, and customers saw the Wisp logo at the top of every chat. A chatbot is something people talk to, so without a picture it now has a face: a wisp of hair that falls in from the edge, two eyes and a mouth, drawn with the same line as the logo on the chatbot's colour. `lib/faces.ts` holds seven wisps, eight pairs of eyes and six mouths as SVG paths, 336 faces in all, and every mouth is a friendly one because this is what greets customers. A face is stored as a number, so it needs no image files, stays sharp at any size, and is the same in the dashboard and in the widget, which both draw it from that file. It blinks when you point at it and while it looks for an answer.

A new chatbot takes the first colour its owner isn't using yet (`lib/accents.ts`) and a face whose eyes and mouth none of their other chatbots has. Lines and text on it are white or near-black, whichever has more contrast (`readableOn`). Chatbots are always rounded squares and people always circles, so the two are never confused in a list.

## Timestamps are formatted after hydration

The server (UTC in Docker) does not know the browser's time zone. Formatting a date inside a client component therefore rendered one string on the server and another in the browser, React threw the server HTML for that subtree away and rendered it again, and text typed before that finished (an agent's reply) could be lost. `<LocalTime>` renders in UTC on the server and during hydration — identical on both sides — and switches to the reader's zone right after.

## Billing modes: Stripe, demo, off

With Stripe keys: the saved card or Checkout for upgrades, `cancel_at_period_end` for downgrades (the customer keeps what they paid for; choosing Pro again before the period ends simply resumes), invoices listed from Stripe, and the webhook as the only writer of subscription state. With `BILLING_DEMO=true` and no key, the same Plans page switches plans instantly and says so ("Demo billing: nothing is charged."), which keeps the feature demonstrable on a portfolio deployment. With neither, plans are read-only.

## Email over SMTP with a console fallback

`nodemailer` + five SMTP variables covers Gmail app passwords and every transactional provider without vendor lock-in. When SMTP is not configured the message is printed to the server log, so password reset stays testable in development. Reset responses are identical for known and unknown addresses (no account enumeration), links are single-use and expire in 60 minutes, and all sessions are revoked after a reset.

## Errors: specific for the owner, neutral for visitors

Provider failures are translated into what to fix ("Anthropic rejected the API key… check ANTHROPIC_API_KEY") and shown in the playground. The widget and public API only ever say the assistant is temporarily unavailable; configuration details stay in the server log.

## Not done on purpose (yet)

Telegram, hybrid search, OCR, invitations by email, private Google Drive sources, LLM-graded evals.