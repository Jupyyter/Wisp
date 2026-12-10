import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { env } from "@/lib/env";

/**
 * A single shared connection pool for the Next.js process.
 * The pool is stashed on `globalThis` so that hot reloads in development and
 * per-route bundles in production all share one pool instead of each opening
 * their own.
 */
const globalForDb = globalThis as unknown as { __wispPool?: Pool };

function createPool() {
  return new Pool({
    connectionString: env.databaseUrl,
    // DB_POOL_MAX lets you shrink the pool behind PgBouncer or on tiny databases.
    max: Number(process.env.DB_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
  });
}

export const pool = globalForDb.__wispPool ?? createPool();
globalForDb.__wispPool = pool;

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export { schema };
