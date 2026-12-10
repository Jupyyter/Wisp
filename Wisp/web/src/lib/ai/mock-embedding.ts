/**
 * Deterministic "hashing trick" embeddings used when no embedding API key is
 * configured (EMBEDDING_PROVIDER=mock).
 *
 * Each token (and each adjacent token pair) is hashed with FNV-1a 64 into one
 * of `dims` buckets with a +1/-1 sign, then the vector is L2-normalised, so
 * cosine similarity behaves like a bag-of-words overlap score. It is nowhere
 * near a real embedding model, but it makes the whole pipeline (ingest ->
 * retrieve -> cite) runnable end-to-end with zero external services.
 *
 * The Go worker (services/worker/internal/embed/mock.go) implements the exact
 * same algorithm; both sides must stay in sync.
 */

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK64 = 0xffffffffffffffffn;

function fnv1a64(input: string): bigint {
  const bytes = new TextEncoder().encode(input);
  let hash = FNV_OFFSET;
  for (const b of bytes) {
    hash ^= BigInt(b);
    hash = (hash * FNV_PRIME) & MASK64;
  }
  return hash;
}

/** Common English words carry no topical signal; both implementations drop them. */
export const STOPWORDS = new Set<string>(["the", "a", "an", "and", "or", "of", "to", "in", "on", "at", "for", "is", "are", "was", "were", "be", "been", "it", "its", "this", "that", "these", "those", "i", "my", "me", "we", "our", "you", "your", "he", "she", "they", "them", "their", "do", "does", "did", "can", "could", "how", "what", "when", "where", "which", "who", "why", "with", "from", "by", "as", "if", "not", "no", "so", "than", "then", "there", "about", "into", "have", "has", "had", "will", "would", "should", "get", "any", "all", "up", "out", "just", "please", "want", "need", "like", "also", "very", "more"]);

export function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return matches.filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function mockEmbed(text: string, dims: number): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = tokenize(text);
  const add = (feature: string) => {
    const h = fnv1a64(feature);
    const idx = Number(h % BigInt(dims));
    const sign = (h >> 63n) & 1n ? -1 : 1;
    vec[idx] += sign;
  };
  for (let i = 0; i < tokens.length; i++) {
    add(tokens[i]);
    if (i + 1 < tokens.length) add(tokens[i] + " " + tokens[i + 1]);
  }
  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm === 0) {
    vec[0] = 1; // empty text -> unit vector on axis 0 (never NaN)
    return vec;
  }
  return vec.map((v) => v / norm);
}
