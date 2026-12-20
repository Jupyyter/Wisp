import { createHash, randomBytes } from "node:crypto";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no ambiguous chars

function randomString(length: number) {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Public key of a chatbot, safe to embed in HTML: `wsp_pk_...` */
export function generatePublicKey() {
  return `wsp_pk_${randomString(24)}`;
}

/** Secret API key, shown once: `wsp_sk_...` */
export function generateApiKey() {
  const key = `wsp_sk_${randomString(32)}`;
  return { key, prefix: key.slice(0, 12), hash: hashApiKey(key) };
}

/** Token of an invite link (`/invite/<token>`): long enough that it can't be guessed. */
export function generateInviteToken() {
  return randomString(28);
}

/** Short random suffix for chatbot addresses that are already taken. */
export function randomSuffix(length = 4) {
  return randomString(length);
}

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
