# ---- deps ------------------------------------------------------------------
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- build -----------------------------------------------------------------
FROM deps AS build
WORKDIR /app
COPY . .
# Builds the widget and the Next.js app. No database or secrets are needed at
# build time: configuration is read when the container starts.
RUN node scripts/build-widget.mjs && npx next build && npm prune --omit=dev

# ---- runtime ---------------------------------------------------------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN groupadd -r wisp && useradd -r -g wisp -d /app wisp
COPY --from=build --chown=wisp:wisp /app/package.json ./
COPY --from=build --chown=wisp:wisp /app/node_modules ./node_modules
COPY --from=build --chown=wisp:wisp /app/.next ./.next
COPY --from=build --chown=wisp:wisp /app/public ./public
COPY --from=build --chown=wisp:wisp /app/drizzle ./drizzle
COPY --from=build --chown=wisp:wisp /app/scripts/migrate.mjs /app/scripts/root-env.mjs ./scripts/
COPY --from=build --chown=wisp:wisp /app/next.config.mjs ./
RUN mkdir -p /app/data/uploads && chown -R wisp:wisp /app/data
USER wisp
EXPOSE 3000
# Apply pending migrations, then serve.
CMD ["sh", "-c", "node scripts/migrate.mjs && npx next start -p 3000"]
