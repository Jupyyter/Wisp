/**
 * Colours offered for a chatbot: its chat on the website, and its face. White
 * is readable on every one of them. A new chatbot takes the first one its
 * owner isn't using yet, so chatbots are told apart at a glance.
 */
export const ACCENTS = ["#2340e6", "#0f766e", "#c2410c", "#7c3aed", "#15803d", "#be123c", "#0369a1", "#34343c"];

export const DEFAULT_ACCENT = ACCENTS[0];

/** The first accent that isn't among `used`; once all are taken, they go round again. */
export function nextAccent(used: string[]) {
  const taken = new Set(used.map((c) => c.toLowerCase()));
  return ACCENTS.find((c) => !taken.has(c)) ?? ACCENTS[used.length % ACCENTS.length];
}
