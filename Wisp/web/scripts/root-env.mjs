/**
 * Loads the repository's root `.env` (the one next to docker-compose.yml)
 * into process.env, so Docker and local development read the SAME file.
 *
 * Precedence: real environment variables > root .env > web/.env* (which
 * Next.js loads by itself afterwards and never overrides existing values).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const rootEnvPath = path.resolve(webDir, "..", ".env");

/** Minimal dotenv parser: KEY=value, quotes, `export`, comments, CRLF, BOM. */
export function parseEnv(text) {
  const out = {};
  for (const rawLine of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let value = m[2];
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.lastIndexOf(quote) > 0) {
      value = value.slice(1, value.lastIndexOf(quote));
      if (quote === '"') value = value.replace(/\\n/g, "\n");
    } else {
      value = value.replace(/\s+#.*$/, "").trim(); // strip trailing comment
    }
    out[m[1]] = value;
  }
  return out;
}

/**
 * @param {{ verbose?: boolean }} [opts]
 * @returns {{ path: string, found: boolean, loaded: string[], skipped: string[] }}
 */
export function loadRootEnv(opts = {}) {
  const log = (msg) => opts.verbose && console.log(`\x1b[35m[wisp]\x1b[0m ${msg}`);
  const result = { path: rootEnvPath, found: false, loaded: [], skipped: [] };

  if (!existsSync(rootEnvPath)) {
    const txt = rootEnvPath + ".txt";
    if (existsSync(txt)) {
      log(`Found ${txt} — Windows added a hidden .txt extension. Rename it to ".env".`);
    } else {
      log(`No .env at ${rootEnvPath} — using defaults (mock AI). Copy .env.example to .env to configure.`);
    }
    return result;
  }

  let buf = readFileSync(rootEnvPath);
  let text;
  if (buf.length >= 2 && ((buf[0] === 0xff && buf[1] === 0xfe) || buf.includes(0x00))) {
    // PowerShell's `>` writes UTF-16; decode it instead of silently reading garbage.
    text = buf.toString("utf16le");
    log(`${rootEnvPath} is UTF-16 encoded. It was read, but Docker will not parse it — re-save it as UTF-8.`);
  } else {
    text = buf.toString("utf8");
  }

  result.found = true;
  for (const [key, value] of Object.entries(parseEnv(text))) {
    if (process.env[key] !== undefined && process.env[key] !== "") {
      result.skipped.push(key); // already set in the real environment
    } else {
      process.env[key] = value;
      result.loaded.push(key);
    }
  }
  log(`Loaded ${result.loaded.length} variables from ${rootEnvPath}`);

  const local = [".env", ".env.local"].filter((f) => existsSync(path.join(webDir, f)));
  if (local.length) {
    log(
      `Note: web/${local.join(" and web/")} also exist. The root .env wins for any key defined in both — delete the web one to avoid confusion.`,
    );
  }
  return result;
}
