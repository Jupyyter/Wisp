"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CreditCard, LogOut, Settings } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function UserMenu({ name, email, workspace }: { name: string; email: string; workspace: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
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

  async function signOut() {
    setLeaving(true);
    await authClient.signOut().catch(() => {});
    // Back to the public home page (not the login form).
    router.push("/");
    router.refresh();
  }

  const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2.5 rounded-xl py-1 pl-2 pr-1 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
      >
        <span className="hidden text-right sm:block">
          <span className="block max-w-44 truncate text-sm font-medium leading-tight text-fg">{workspace}</span>
          <span className="block max-w-44 truncate text-xs text-fg-3">{email}</span>
        </span>
        <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-semibold text-white">
          {name.slice(0, 1).toUpperCase() || "?"}
        </span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-12 z-40 w-60 animate-fade-in rounded-xl border border-line bg-surface p-1 shadow-pop">
          <div className="border-b border-line px-2.5 pb-2.5 pt-2">
            <div className="truncate text-sm font-medium text-fg">{name}</div>
            <div className="truncate text-xs text-fg-3">{email}</div>
          </div>
          <div className="pt-1">
            <Link href="/app/settings" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <Settings className="size-4 text-fg-4" /> Settings
            </Link>
            <Link href="/app/billing" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <CreditCard className="size-4 text-fg-4" /> Billing
            </Link>
            <button type="button" role="menuitem" className={item} onClick={signOut} disabled={leaving}>
              <LogOut className="size-4 text-fg-4" /> {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
