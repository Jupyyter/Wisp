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

- `src/app` — routes. `app/[project]/*` is a project's dashboard, `app/(account)/*` the pages that belong to a person (projects, new project, account), `(auth)/invite/[token]` the public invite page, `api/v1/*` the public API, `api/internal/*` the worker API, `api/billing/*` Stripe.
- `src/app/globals.css` — design tokens for light and dark mode. Components use the semantic classes (`bg-surface`, `text-fg-2`, `border-line`…), never raw colours.
- `src/app/fonts` + `src/app/fonts.ts` — bundled typefaces (SUSE for the interface, Literata for quoted passages), loaded with `next/font/local`.
- `src/components/ui` — shared primitives (Button, Input, Card, Modal, Toast, CodeBlock, ThemeToggle, Knot, ThreadLink, LocalTime).
- `src/lib/ai` — embeddings, retrieval, model providers (incl. mock), the SSE chat pipeline.
- `src/lib/projects.ts`, `src/lib/permissions.ts`, `src/lib/members.ts` — projects and who may do what in them, members and invite links.
- `src/lib/billing.ts`, `src/lib/mail.ts`, `src/lib/jobs.ts`, `src/lib/env.ts` — billing, email, ingest jobs, configuration.
- `src/widget` — the embeddable widget (built by `scripts/build-widget.mjs`).
