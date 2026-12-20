# Wisp — web app

Next.js 16 (App Router, Cache Components), TypeScript, Tailwind v4, Drizzle ORM, Better Auth, Vercel AI SDK, Stripe, nodemailer.

See the [root README](../README.md) for setup. Configuration lives in the **repo-root `.env`** (not in this folder); the npm scripts load it through `scripts/with-env.mjs`.

```bash
npm install
npm run db:migrate      # apply ./drizzle migrations
npm run dev             # also builds public/widget.js
npm run typecheck && npm run lint
npm run db:generate     # new migration after editing src/lib/db/schema.ts
```

Layout:

- `src/app` — routes. `app/(home)` is all chatbots, `app/[chatbot]/*` the pages of one (inbox, knowledge, playground, and `(settings)`: assistant, widget, api, managers), `app/plans` the plans, `(auth)/invite/[token]` the public invite page, `api/v1/*` the public API, `api/internal/*` the worker API, `api/billing/*` Stripe.
- `src/app/globals.css` — design tokens, computed from one colour (`--paint`, the open chatbot's) for light and dark mode. Components use the semantic classes (`bg-frame`, `bg-brand`, `text-fg-2`, `border-line`…), never raw colours.
- `src/app/fonts` + `src/app/fonts.ts` — bundled typefaces (Rubik for the interface, Literata for quoted passages), loaded with `next/font/local`.
- `src/components/ui` — shared primitives (Button, Input, Modal, Toast, Card, Badge, EmptyState, Segmented, CodeBlock, ThemeToggle, Knot, ThreadLink, LocalTime).
- `src/components/app` — the dashboard. `sidebar.tsx` is the menu and paints the dashboard, `way.tsx` the links that light up at the click (use `<WayLink>` between dashboard pages), `panes.tsx` the two page shapes: `<Scroll>` (cards) and `<Panes>` (list + open item). Don't add a `loading.tsx` under `src/app/app`: it makes every click slower (see DECISIONS.md).
- `src/components/site-shell.tsx` + `site-panel.tsx` — the public pages and their menu.
- `src/components/chatbot-picture.tsx` + `src/lib/faces.ts` — how a chatbot looks: its picture or its drawn face.
- `src/lib/ai` — embeddings, retrieval, model providers (incl. mock), the SSE chat pipeline.
- `src/lib/chatbots.ts`, `src/lib/permissions.ts`, `src/lib/managers.ts` — chatbots and who may do what with them, managers and invite links.
- `src/lib/billing.ts`, `src/lib/mail.ts`, `src/lib/jobs.ts`, `src/lib/env.ts` — billing, email, ingest jobs, configuration.
- `src/widget` — the embeddable widget (built by `scripts/build-widget.mjs`).
