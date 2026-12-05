// Generates a cross-language fixture so the Go worker's mock embedder can be
// verified against the TypeScript implementation. Run: npx tsx scripts/gen-embed-fixture.ts
import { writeFileSync } from "node:fs";
import { mockEmbed, tokenize } from "../src/lib/ai/mock-embedding";

const texts = [
  "Hello world",
  "The quick brown fox jumps over the lazy dog.",
  "Refunds are processed within 5-7 business days. Contact support@example.com!",
  "Ștefan cel Mare și Sfânt — Bucureşti, România (1457–1504)",
  "",
  "a",
  "数据库 索引 性能 优化 PostgreSQL pgvector",
];
const dims = 64;
const out = texts.map((t) => ({ text: t, tokens: tokenize(t), vector: mockEmbed(t, dims) }));
writeFileSync("../services/worker/internal/embed/testdata/mock_fixture.json", JSON.stringify({ dims, cases: out }, null, 1));
console.log("fixture written with", out.length, "cases");
