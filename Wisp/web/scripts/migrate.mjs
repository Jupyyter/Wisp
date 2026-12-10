/**
 * Applies pending SQL migrations from ./drizzle (plain Node, no TypeScript
 * toolchain needed, so it also runs inside the production container).
 * Usage: npm run db:migrate   (reads the repo-root .env, then web/.env*)
 */
import nextEnv from "@next/env";
import { loadRootEnv } from "./root-env.mjs";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

loadRootEnv(); // repo-root .env first (wins), then web/.env* like Next.js
nextEnv.loadEnvConfig(process.cwd());
const url = process.env.DATABASE_URL ?? "postgres://wisp:wisp@localhost:5432/wisp";

const pool = new Pool({ connectionString: url, max: 1 });
try {
  console.log("Applying migrations...");
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("Migrations applied.");
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
