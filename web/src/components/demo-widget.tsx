"use client";

import { useEffect } from "react";

/**
 * Puts the chat on this page the way a customer's website does: with the
 * script tag from the Widget page. Going back to the dashboard doesn't load a
 * new page, so whatever was added here has to be taken off again on leaving.
 */
export function DemoWidget({ src, botKey }: { src: string; botKey: string }) {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.botKey = botKey;
    script.dataset.theme = "auto"; // follows this page's light or dark mode
    document.body.appendChild(script);
    return () => {
      script.remove();
      (window as unknown as { wispWidget?: { remove(): void } }).wispWidget?.remove();
    };
  }, [src, botKey]);
  return null;
}
