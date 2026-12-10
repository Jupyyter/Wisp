"use client";

import { useEffect } from "react";

/**
 * Removes a one-time query string (?checkout=success…) from the address bar
 * once the page has shown its message, so a reload doesn't repeat it.
 */
export function CleanUrl({ path }: { path: string }) {
  useEffect(() => {
    window.history.replaceState(null, "", path);
  }, [path]);
  return null;
}
