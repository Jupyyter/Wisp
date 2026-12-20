/**
 * A citation marker: [1], or the grouped form some models write, [1, 2].
 * Shared by the renderer and by citedNumbers so that what is drawn as a
 * citation and what is counted as one never disagree.
 */
const CITE = String.raw`\[(\d+(?:\s*,\s*\d+)*)\]`;

/**
 * Passage numbers a message points at, in order, limited to the passages it
 * was given: "[2] … [1, 2]" with three passages gives [1, 2].
 */
export function citedNumbers(content: string, available: number): number[] {
  const found: number[] = [];
  const re = new RegExp(CITE, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(content))) {
    for (const part of m[1].split(",")) {
      const n = Number(part);
      if (n >= 1 && n <= available && found.indexOf(n) === -1) found.push(n);
    }
  }
  return found.sort((a, b) => a - b);
}

/** An excerpt as it is quoted: with "…" where it was cut off, as it is when it ends with its sentence. */
export function quoted(excerpt: string): string {
  return /[.!?]["')\]]*$/.test(excerpt) ? excerpt : `${excerpt}…`;
}

/**
 * Very small markdown subset renderer (bold, inline code, bullets, paragraphs).
 * Citation markers like [1] become <span class="cite"><i>[</i>1<i>]</i></span>: the
 * stylesheets draw a ring around the number and hide the brackets, while the
 * text itself (what gets copied or read aloud) is still "[1]". A grouped marker
 * such as [1, 2] becomes one ring per number. The "cites" around them doesn't wrap.
 */
export function renderMarkdownLite(md: string | null | undefined): string {
  if (!md) return "";
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s: string) =>
    esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|\s)_([^_\n]+)_(?=$|[\s.,;:!?)])/g, "$1<em>$2</em>")
      .replace(new RegExp(` *${CITE}`, "g"), (marker, list: string) => {
        const rings = list
          .split(",")
          .map((n) => `<span class="cite"><i>[</i>${n.trim()}<i>]</i></span>`)
          .join("");
        // Tied to the word in front of it, so that a ring never starts a line.
        return `<span class="cites">${marker.startsWith(" ") ? "\u00a0" : ""}${rings}</span>`;
      });

  const blocks = md.trim().split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block.split("\n");
      if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
      }
      return `<p>${lines.map(inline).join("<br/>")}</p>`;
    })
    .join("");
}
