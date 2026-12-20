import localFont from "next/font/local";
import { GeistMono } from "geist/font/mono";

/**
 * Typefaces, bundled in ./fonts so nothing is fetched from the network.
 *
 *   Rubik     the interface and the headlines. Its softened corners go with the chatbots' drawn faces
 *   Literata  passages quoted from the customer's documents: the sources speaking
 *   Geist Mono  code, keys and ids only
 *
 * Each family ships as two subsets. The Latin file covers English; the
 * extended file is only downloaded when a page shows a character from it
 * (names like "Ștefan", sources written in other European languages).
 */
// next/font reads these options at build time, so every value has to be written
// out as a literal (no shared constants): the two unicode ranges repeat below.

// The metric-matched system fallback is attached to the *extended* face, so
// the stack reads "Rubik, Rubik extended, adjusted Arial" and a missing glyph
// reaches the extended file before it reaches the system font.
const sans = localFont({
  src: "./fonts/rubik-latin.woff2",
  variable: "--font-rubik",
  weight: "300 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
const sansExt = localFont({
  src: "./fonts/rubik-latin-ext.woff2",
  variable: "--font-rubik-ext",
  weight: "300 900",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});
const serif = localFont({
  src: "./fonts/literata-latin.woff2",
  variable: "--font-literata",
  weight: "200 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
const serifExt = localFont({
  src: "./fonts/literata-latin-ext.woff2",
  variable: "--font-literata-ext",
  weight: "200 900",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

/** Class names that define the font CSS variables; put them on <html>. */
export const fontVariables = [sans, sansExt, serif, serifExt, GeistMono].map((f) => f.variable).join(" ");
