/**
 * Finding the words inside a passage that matter: the part worth showing as
 * an excerpt, and the sentence an answer was taken from. Plain word overlap,
 * so it costs nothing and works the same on the server and in the browser.
 * Everything returned is the document's own text, never a rewording.
 */

// The commonest English words. Two sentences sharing these have nothing in common.
const COMMON = new Set(
  "the and for are but not you your all any can had has have her his him how its our out was were who why will with this that they them then than there their what when where which while from into over also been being does did doing just more most other some such only own same very here about after before between could should would each few both may might must shall per via etc".split(" "),
);

/** The words of a text that carry meaning, cut to their first six letters so "refunded" meets "refunds". */
function stems(text: string): Set<string> {
  const found = new Set<string>();
  for (const w of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (/^\d+$/.test(w)) found.add(w);
    else if (w.length > 2 && !COMMON.has(w)) found.add(w.slice(0, 6));
  }
  return found;
}

/** Splits a text into sentences. Joined together again they give exactly the same text. */
export function sentences(text: string): string[] {
  return text.match(/[^.!?\n]+(?:[.!?]+(?=["')\]]*(?:\s|$))["')\]]*|[.!?](?=\S)|\n+|$)\s*/g)?.reduce<string[]>((out, piece) => {
    // "larch.example" or "v1.2" is not the end of a sentence: glue it back to what came before.
    const previous = out[out.length - 1];
    if (previous && /[.!?]$/.test(previous)) out[out.length - 1] = previous + piece;
    else out.push(piece);
    return out;
  }, []) ?? [text];
}

/** How much a sentence has in common with what is being looked for. Figures count double: "30 days" is rarely a coincidence. */
function overlap(sentence: string, wanted: Set<string>) {
  let score = 0;
  for (const s of stems(sentence)) if (wanted.has(s)) score += /^\d+$/.test(s) ? 2 : 1;
  return score;
}

/**
 * The sentences of a passage that back a statement (the part of an answer in
 * front of its [1]): the closest one, and its neighbours in score when the
 * statement draws on two. Empty when nothing is close enough to point at.
 */
export function backingSentences(passage: string, statement: string): { text: string; marked: boolean }[] {
  const parts = sentences(passage);
  const wanted = stems(statement);
  const scores = parts.map((p) => overlap(p, wanted));
  const best = Math.max(0, ...scores);
  return parts.map((text, i) => ({ text, marked: best >= 3 && scores[i] >= Math.max(3, best * 0.7) }));
}

/**
 * The part of an answer that a citation number stands behind: the sentence
 * that carries its marker, with the sentences before it that have none of
 * their own ("Yes. Annual plans are refunded in full. Ask within 30 days [1].").
 */
export function statementFor(answer: string, n: number): string {
  const plain = answer
    .replace(/\*\*|`/g, "")
    // "…within 30 days. [1]" is about the sentence before the marker: move the full stop behind it.
    .replace(/([.!?])((?:\s*\[[\d,\s]+\])+)/g, "$2$1");
  const statement: string[] = [];
  let run: string[] = [];
  for (const sentence of sentences(plain)) {
    run.push(sentence);
    const numbers = [...sentence.matchAll(/\[([\d,\s]+)\]/g)].flatMap((m) => m[1].split(",").map(Number));
    if (numbers.includes(n)) statement.push(...run);
    if (numbers.length > 0 || /\n\s*$/.test(sentence)) run = [];
  }
  return statement.join(" ");
}

const EXCERPT = 240;

/** About 240 characters of a passage, from the sentence closest to the question on (or from its start, if none is). */
export function excerptFor(passage: string, question: string): string {
  const flat = passage.replace(/\s+/g, " ").trim();
  if (flat.length <= EXCERPT) return flat;
  const parts = sentences(flat);
  const wanted = stems(question);
  let best = 0;
  let bestScore = 0;
  parts.forEach((p, i) => {
    const score = overlap(p, wanted);
    if (score > bestScore) [best, bestScore] = [i, score];
  });
  let from = parts.slice(0, best).join("").length;
  // Close to the end there is room to spare: start earlier, at the beginning of a sentence.
  while (best > 0 && flat.length - from < EXCERPT) from -= parts[--best].length;
  const cut = flat.slice(from, from + EXCERPT);
  return from + EXCERPT >= flat.length ? cut.trim() : cut.replace(/\s+\S*$/, "");
}
