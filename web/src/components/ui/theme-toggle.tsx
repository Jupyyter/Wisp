"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type Theme = "light" | "dark";

const listeners = new Set<() => void>();

/** The theme on the page right now (the head script has already applied the saved one). */
function readTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

/** Switches the page in a single frame: without this, everything that has a colour transition would fade in behind the rest. */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.setAttribute("data-theme-switching", "");
  root.setAttribute("data-theme", theme);
  void root.offsetHeight; // the new colours are computed while transitions are off
  colourBrowserBar();
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-theme-switching")));
}

/** On phones the browser's own bar follows the chosen theme too, not the device's. */
function colourBrowserBar() {
  const room = getComputedStyle(document.body).backgroundColor;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", room));
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  applyTheme(theme);
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  colourBrowserBar();
  listeners.add(cb);
  // Another tab changed the theme: follow it.
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY && (e.newValue === "light" || e.newValue === "dark")) {
      applyTheme(e.newValue);
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * The sun / moon button: one click switches between light and dark.
 * Both icons are in the page and CSS shows the one for the current theme, so
 * the right one is there from the first paint.
 *   tone  "frame" when the button sits on a painted panel
 */
export function ThemeToggle({ className, tone = "stage" }: { className?: string; tone?: "stage" | "frame" }) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);
  const label = theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme";
  return (
    <button
      type="button"
      // Read at the moment of the click, so it can't act on a stale render.
      onClick={() => setTheme(readTheme() === "dark" ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
        tone === "frame" ? "text-frame-fg-2 hover:bg-white/15 hover:text-frame-fg" : "text-fg-2 hover:bg-surface-3 hover:text-fg",
        className,
      )}
    >
      <Sun className="size-5 dark:hidden" strokeWidth={2} aria-hidden />
      <Moon className="hidden size-5 dark:block" strokeWidth={2} aria-hidden />
    </button>
  );
}
