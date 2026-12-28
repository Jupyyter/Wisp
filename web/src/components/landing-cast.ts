import type { Look } from "@/components/chatbot-picture";

/** The chatbots on the landing page. The first one, Larch Assistant, plays the lead. */
export const CAST: Look[] = [
  { image: null, face: 2, accentColor: "#2340e6" },
  { image: null, face: 5 + 7 * 2, accentColor: "#c2410c" },
  { image: null, face: 4 + 7 * 6 + 56, accentColor: "#0f766e" },
  { image: null, face: 1 + 7 * 4 + 56 * 4, accentColor: "#7c3aed" },
  { image: null, face: 3 + 7 + 56 * 5, accentColor: "#be123c" },
];

export const LARCH = CAST[0];
