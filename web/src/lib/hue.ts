/** A hue (0 to 345) that stays the same for the same text, for telling people without a picture apart. */
export function hueOf(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 24) * 15;
}

/** A small sign in a hue of its own, with white on it: dark enough for a letter, and as strong as the theme wants it. */
export const tintOf = (hue: number) => `oklch(0.56 var(--tint) ${hue})`;

/** The colour of such a person's round picture. */
export const colourOf = (seed: string) => tintOf(hueOf(seed));
