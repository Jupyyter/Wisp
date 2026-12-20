/**
 * Text colour that stays legible on a background of `hex` (e.g. a chatbot's
 * accent colour, which its managers choose freely): white on dark colours,
 * ink on light ones.
 */
export function readableOn(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  // Contrast against white vs. against the ink colour (#131318, luminance ≈ 0.007).
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.057 ? "#ffffff" : "#131318";
}
