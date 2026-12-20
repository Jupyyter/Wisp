"use client";

import { Check, Info, TriangleAlert, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; title: string; description?: string };

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: ToastItem[] = [];

function emit() {
  for (const l of listeners) l();
}

function push(kind: ToastKind, title: string, description?: string) {
  const id = nextId++;
  items = [...items, { id, kind, title, description }].slice(-4);
  emit();
  setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4000);
}

function dismiss(id: number) {
  if (!items.some((t) => t.id === id)) return;
  items = items.filter((t) => t.id !== id);
  emit();
}

/** Fire a toast from anywhere on the client: toast.success("Saved"). */
export const toast = {
  success: (title: string, description?: string) => push("success", title, description),
  error: (title: string, description?: string) => push("error", title, description),
  info: (title: string, description?: string) => push("info", title, description),
};

const icons = {
  success: <Check className="size-4" strokeWidth={3} />,
  error: <TriangleAlert className="size-4" strokeWidth={2.5} />,
  info: <Info className="size-4" strokeWidth={2.5} />,
};
const discs = { success: "bg-[#5fe3ad] text-[#053524]", error: "bg-[#ffb3c4] text-[#5c0a22]", info: "bg-white text-frame" };

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => items,
    () => EMPTY,
  );

  return (
    // At the top, because the buttons that bring them up are at the bottom (Reply, Save) or at the sides.
    // Toasts stay clickable while a dialog makes the rest of the page inert.
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 sm:p-5"
      role="region"
      aria-label="Notifications"
      data-stays-interactive
    >
      {list.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className="popup on-frame pointer-events-auto flex w-full max-w-sm animate-toast-in items-center gap-3.5 rounded-3xl bg-frame py-3 pl-3.5 pr-3 text-frame-fg shadow-pop"
        >
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", discs[t.kind])}>{icons[t.kind]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-base font-[620] leading-snug text-frame-fg">{t.title}</div>
            {t.description && <div className="mt-0.5 text-sm leading-snug text-frame-fg-2">{t.description}</div>}
          </div>
          <button onClick={() => dismiss(t.id)} className="flex size-9 shrink-0 items-center justify-center rounded-xl text-frame-fg-2 transition-colors hover:bg-white/15 hover:text-frame-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring" aria-label="Dismiss">
            <X className="size-[18px]" strokeWidth={2.25} />
          </button>
        </div>
      ))}
    </div>
  );
}
