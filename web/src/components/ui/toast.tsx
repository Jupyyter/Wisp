"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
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
  success: <CheckCircle2 className="size-4 text-ok" />,
  error: <AlertTriangle className="size-4 text-danger" />,
  info: <Info className="size-4 text-info" />,
};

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
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end" role="region" aria-label="Notifications">
      {list.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 shadow-pop",
          )}
        >
          <span className="mt-0.5 shrink-0">{icons[t.kind]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-fg">{t.title}</div>
            {t.description && <div className="mt-0.5 text-[13px] leading-snug text-fg-3">{t.description}</div>}
          </div>
          <button onClick={() => dismiss(t.id)} className="rounded-md p-1 text-fg-4 hover:bg-surface-2 hover:text-fg" aria-label="Dismiss">
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
