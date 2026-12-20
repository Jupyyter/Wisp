/**
 * The faces of chatbots that have no picture: a wisp of hair, two eyes and a
 * mouth, drawn with one line on the chatbot's own colour. A face is just a
 * number, so a chatbot looks the same everywhere: in the dashboard and in the
 * chat on a customer's website, which both draw it from this file.
 *
 * Every part is SVG path data in a 48 x 48 square. `line` is drawn with the
 * pencil, `fill` is filled in.
 */
type Part = { line?: string; fill?: string; width?: number };

/** A filled circle and an outlined one, as path data. */
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const DOTS = ring(16.5, 23, 2.9) + ring(31.5, 23, 2.9);

/** They fall in from the top edge. */
const WISPS: Part[] = [
  { line: "M22-2C20.5 6 25 10.5 32.5 9" },
  { line: "M26-2C27.5 6 23 10.5 15.5 9" },
  { line: "M26-2C18.5 2 18.5 11.5 24.8 11.5C30 11.5 29.8 4.8 25 5.6" },
  { line: "M15-2v7M24-2v10M33-2v7" },
  { line: "M12-2C15 7.5 26 11.5 37 8.5" },
  { line: "M21.5-2C20.5 4.5 17 8 11.5 8.5M26.5-2C27.5 4.5 31 8 36.5 8.5" },
  {},
];

const EYES: Part[] = [
  { fill: DOTS },
  { line: "M17 19.5v7M31 19.5v7", width: 4.6 },
  { line: "M12.3 25.5q4.3-7 8.6 0M27.1 25.5q4.3-7 8.6 0" },
  { line: ring(16, 23, 4) + ring(32, 23, 4) },
  { fill: ring(16.5, 23, 2.9), line: "M27.2 22.5q4.3 4 8.6 0" },
  { line: "M12.3 21.5q4.3 5.5 8.6 0M27.1 21.5q4.3 5.5 8.6 0" },
  { fill: ring(15.5, 23, 2) + ring(32.5, 23, 2), line: `${ring(15.5, 23, 6)}${ring(32.5, 23, 6)}M21.5 22q2.5-2 5 0`, width: 2.5 },
  { fill: ring(16.5, 24.5, 2.9) + ring(31.5, 24.5, 2.9), line: "M12.8 17.5q3.7-4 7.4 0M27.8 17.5q3.7-4 7.4 0", width: 2.6 },
];

/** All of them friendly: this is the face that greets customers. */
const MOUTHS: Part[] = [
  { line: "M16.5 33q7.5 8 15 0" },
  { fill: "M15.5 32.5h17c0 5.5-3.7 9-8.5 9s-8.5-3.5-8.5-9z" },
  { line: "M17.5 35.5c5.5 2 10 .5 12.5-4" },
  { line: "M16.5 33.5q3.75 6 7.5 0q3.75 6 7.5 0" },
  { line: "M19.5 34.5q4.5 4.5 9 0" },
  { fill: "M19.5 33h9c.8 0 1 .7.9 1.3c-.5 3.2-2.7 5.2-5.4 5.2s-4.9-2-5.4-5.2c-.1-.6.1-1.3.9-1.3z" },
];

export const FACE_COUNT = WISPS.length * EYES.length * MOUTHS.length;

/** Which part of each kind a face is made of. */
const pick = (face: number) => {
  const n = Math.abs(Math.trunc(face)) % FACE_COUNT;
  return { wisp: n % WISPS.length, eyes: Math.floor(n / WISPS.length) % EYES.length, mouth: Math.floor(n / WISPS.length / EYES.length) };
};

const LINE = 3;

/** A face as drawing instructions: `eyes` is a group of its own, so it can blink. */
export function faceParts(face: number) {
  const { wisp, eyes, mouth } = pick(face);
  const draw = (p: Part) => ({ line: p.line, fill: p.fill, width: p.width ?? LINE });
  return { wisp: draw(WISPS[wisp]), eyes: draw(EYES[eyes]), mouth: draw(MOUTHS[mouth]) };
}

/** The same as SVG markup in the current text colour, for where there is no React (the widget). */
export function faceSvg(face: number) {
  const { wisp, eyes, mouth } = faceParts(face);
  const paths = [wisp, eyes, mouth].map(
    (p) =>
      (p.line ? `<path d="${p.line}" fill="none" stroke="currentColor" stroke-width="${p.width}" stroke-linecap="round" stroke-linejoin="round"/>` : "") +
      (p.fill ? `<path d="${p.fill}" fill="currentColor"/>` : ""),
  );
  return `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">${paths.join("")}</svg>`;
}

/** Any face. With `used`, one whose eyes and mouth are both different from all of those (as long as there is one). */
export function nextFace(used: number[] = []) {
  const taken = used.map(pick);
  let face = 0;
  for (let i = 0; i < 40; i++) {
    face = Math.floor(Math.random() * FACE_COUNT);
    const f = pick(face);
    if (!taken.some((t) => t.eyes === f.eyes || t.mouth === f.mouth)) return face;
  }
  return face;
}
