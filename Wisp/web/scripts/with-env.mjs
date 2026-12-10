#!/usr/bin/env node
/**
 * Runs a command with the repository's root .env loaded:
 *   node scripts/with-env.mjs next dev
 * Used by the npm scripts so `npm run dev` and `docker compose up` share one
 * configuration file.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { loadRootEnv, webDir } from "./root-env.mjs";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("usage: node scripts/with-env.mjs <command> [args...]");
  process.exit(2);
}

loadRootEnv({ verbose: true });

// Make local binaries (next, drizzle-kit, …) resolvable even when this file
// is run directly instead of through `npm run`.
const binDir = path.join(webDir, "node_modules", ".bin");
const env = { ...process.env, PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ""}` };

const quoted = args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(" ");
const child = spawn(quoted, { stdio: "inherit", shell: true, env, cwd: webDir });

// Let the child handle Ctrl+C; we just wait for it and mirror its exit code.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => child.kill("SIGTERM"));
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
