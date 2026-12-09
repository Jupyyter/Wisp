"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type ThemePref = "light" | "dark" | "system";
const KEY = THEME_KEY;

const listeners = new Set<() => void>();

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function applyTheme(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {}
  applyTheme(pref);
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (readPref() === "system") applyTheme("system");
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      applyTheme(readPref());
      cb();
    }
  };
  mq.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
}

const OPTIONS: { id: ThemePref; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

/**
 * Theme menu (light / dark / system).
 *   tone       "frame" when the button sits on the night frame
 *   placement  where the menu opens: below (default) or above the button
 *   align      which edge of the button the menu lines up with
 */
export function ThemeToggle({
  className,
  tone = "stage",
  placement = "down",
  align = "right",
}: {
  className?: string;
  tone?: "stage" | "frame";
  placement?: "down" | "up";
  align?: "right" | "left";
}) {
  const pref = useSyncExternalStore(subscribe, readPref, () => "system" as ThemePref);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const Current = OPTIONS.find((o) => o.id === pref)?.icon ?? Monitor;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Change theme"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex size-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
          tone === "frame" ? "text-frame-fg-2 hover:bg-frame-2 hover:text-frame-fg" : "text-fg-3 hover:bg-surface-2 hover:text-fg",
        )}
      >
        <Current className="size-[18px]" strokeWidth={1.75} />
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            "on-stage absolute z-40 w-40 animate-fade-in rounded-2xl border border-line bg-surface p-1.5 text-fg shadow-pop",
            placement === "up" ? "bottom-11" : "top-11",
            align === "left" ? "left-0" : "right-0",
          )}
        >
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              role="menuitemradio"
              aria-checked={pref === o.id}
              onClick={() => {
                setThemePref(o.id);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors",
                pref === o.id ? "bg-brand-soft font-[550] text-brand-text" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              <o.icon className="size-4" strokeWidth={1.75} />
              {o.label}
              {pref === o.id && <Check className="ml-auto size-3.5" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
