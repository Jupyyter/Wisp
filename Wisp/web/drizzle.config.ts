// DATABASE_URL comes from the repo-root .env (npm scripts run through scripts/with-env.mjs).
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://wisp:wisp@localhost:5432/wisp",
  },
  strict: true,
  verbose: true,
});
