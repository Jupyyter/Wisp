#!/usr/bin/env node
/**
 * Wisp evals: runs evals/questions.json against a live bot and scores
 *   - retrieval hit rate   (expected source appears in the top-k citations)
 *   - citation precision   (expected source is the #1 citation)
 *   - answer keyword match (all expected keywords present in the answer)
 *   - handoff accuracy     (bot escalates exactly when it should)
 *   - abstention           (out-of-scope questions are not answered confidently)
 *   - latency to first token / total
 *
 * Usage:
 *   node evals/run.mjs --url http://localhost:3000 --key wsp_pk_... [--out evals/results.json]
 *
 * Before running, add evals/fixtures/acme-policies.pdf and the "Shipping FAQ"
 * text (see evals/fixtures/README.md) to the workspace that owns the key.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv.slice(2).map((a, i, all) => (a.startsWith("--") ? [a.slice(2), all[i + 1]] : [])).filter((x) => x.length),
);
const url = (args.url ?? process.env.WISP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const key = args.key ?? process.env.WISP_BOT_KEY;
if (!key) {
  console.error("Missing --key (bot public key wsp_pk_… or API key wsp_sk_…)");
  process.exit(2);
}
const headers = key.startsWith("wsp_sk_")
  ? { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }
  : { "X-Bot-Key": key, "Content-Type": "application/json" };

const { cases } = JSON.parse(readFileSync(path.join(here, "questions.json"), "utf8"));

async function ask(question) {
  const t0 = performance.now();
  let firstToken = null;
  const res = await fetch(`${url}/api/v1/chat`, { method: "POST", headers, body: JSON.stringify({ message: question, visitorId: "evals" }) });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const out = { answer: "", citations: [], handoff: false };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = /^event: (.+)$/m.exec(block)?.[1];
      const data = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("\n");
      if (ev === "citations") out.citations = JSON.parse(data);
      else if (ev === "delta") {
        if (firstToken === null) firstToken = performance.now() - t0;
        out.answer += JSON.parse(data).text;
      } else if (ev === "handoff") out.handoff = true;
      else if (ev === "error") throw new Error(JSON.parse(data).message);
    }
  }
  out.ttft = firstToken ?? performance.now() - t0;
  out.total = performance.now() - t0;
  return out;
}

const ABSTAIN = /couldn't find|could not find|don't know|do not know|not (?:covered|in the)|no information/i;

const results = [];
for (const c of cases) {
  process.stdout.write(`• ${c.id.padEnd(18)} `);
  try {
    const r = await ask(c.question);
    const names = r.citations.map((x) => x.sourceName.toLowerCase());
    const hit = c.expectSource ? names.some((n) => n.includes(c.expectSource.toLowerCase())) : null;
    const top1 = c.expectSource ? names[0]?.includes(c.expectSource.toLowerCase()) ?? false : null;
    const keywords = c.expectKeywords.length ? c.expectKeywords.every((k) => r.answer.toLowerCase().includes(k.toLowerCase())) : null;
    const handoffOk = r.handoff === c.expectHandoff;
    const abstained = c.expectNoAnswer ? ABSTAIN.test(r.answer) || r.citations.length === 0 : null;
    const pass = (hit ?? true) && (keywords ?? true) && handoffOk && (abstained ?? true);
    results.push({ id: c.id, pass, hit, top1, keywords, handoffOk, abstained, ttftMs: Math.round(r.ttft), totalMs: Math.round(r.total), answer: r.answer.slice(0, 300), topCitation: r.citations[0]?.sourceName ?? null, topScore: r.citations[0]?.score ?? null });
    console.log(pass ? "PASS" : "FAIL", `hit=${fmt(hit)} top1=${fmt(top1)} kw=${fmt(keywords)} handoff=${fmt(handoffOk)} abstain=${fmt(abstained)} ttft=${Math.round(r.ttft)}ms`);
  } catch (err) {
    results.push({ id: c.id, pass: false, error: String(err.message) });
    console.log("ERROR", err.message);
  }
}

const rate = (k) => {
  const xs = results.filter((r) => r[k] !== null && r[k] !== undefined);
  return xs.length ? `${Math.round((100 * xs.filter((r) => r[k]).length) / xs.length)}% (${xs.filter((r) => r[k]).length}/${xs.length})` : "n/a";
};
const avg = (k) => Math.round(results.filter((r) => r[k]).reduce((a, r) => a + r[k], 0) / Math.max(1, results.filter((r) => r[k]).length));

console.log("\nSummary");
console.log(`  overall pass        ${rate("pass")}`);
console.log(`  retrieval hit@k     ${rate("hit")}`);
console.log(`  retrieval top-1     ${rate("top1")}`);
console.log(`  keyword match       ${rate("keywords")}`);
console.log(`  handoff accuracy    ${rate("handoffOk")}`);
console.log(`  abstention          ${rate("abstained")}`);
console.log(`  avg time to 1st tok ${avg("ttftMs")} ms · avg total ${avg("totalMs")} ms`);

const outFile = args.out ?? path.join(here, "results.json");
writeFileSync(outFile, JSON.stringify({ url, ranAt: new Date().toISOString(), results }, null, 2));
console.log(`\nWrote ${path.relative(process.cwd(), outFile)}`);
process.exit(results.every((r) => r.pass) ? 0 : 1);

function fmt(v) {
  return v === null || v === undefined ? "-" : v ? "✓" : "✗";
}
