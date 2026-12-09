"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown, CreditCard, LogOut, Settings } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { reloadTo } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * A person's picture (from Google or GitHub) or, without one, their initial in
 * a ring. Sized by the caller; on the frame by default.
 */
export function Avatar({ name, image, className }: { name: string; image?: string | null; className?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- provider avatars come from many hosts; no need for next/image here
      <img src={image} alt="" referrerPolicy="no-referrer" className={cn("size-9 shrink-0 rounded-full object-cover", className)} />
    );
  }
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-frame-accent text-sm font-[650] text-frame-fg",
        className,
      )}
    >
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

/**
 * Account menu on the night frame.
 *   variant="rail"  full row at the foot of the rail; the menu opens upwards
 *   variant="bar"   avatar only, in the phone top bar; the menu opens downwards
 */
export function UserMenu({
  name,
  email,
  image,
  workspace,
  variant = "rail",
}: {
  name: string;
  email: string;
  image?: string | null;
  workspace: string;
  variant?: "rail" | "bar";
}) {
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
    // Back to the public home page (not the login form), as a full page load so
    // nothing rendered for this session stays around.
    reloadTo("/");
  }

  const item = "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg";
  const avatar = <Avatar name={name} image={image} />;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={cn(
          "flex items-center rounded-full transition-colors hover:bg-frame-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
          variant === "rail" ? "w-full gap-2.5 py-1.5 pl-1.5 pr-3 text-left" : "p-0",
          open && "bg-frame-2",
        )}
      >
        {avatar}
        {variant === "rail" && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-[550] leading-tight text-frame-fg">{workspace}</span>
              <span className="block truncate text-xs leading-tight text-frame-fg-3">{email}</span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-frame-fg-3" />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            "on-stage absolute z-40 w-60 animate-fade-in rounded-2xl border border-line bg-surface p-1.5 text-fg shadow-pop",
            variant === "rail" ? "bottom-full left-0 mb-2" : "right-0 top-11",
          )}
        >
          <div className="border-b border-line px-2.5 pb-2.5 pt-2">
            <div className="truncate text-sm font-[550] text-fg">{name}</div>
            <div className="truncate text-xs text-fg-3">{email}</div>
            {variant === "bar" && <div className="mt-1 truncate text-xs text-fg-3">{workspace}</div>}
          </div>
          <div className="pt-1.5">
            <Link href="/app/settings" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <Settings className="size-4 text-fg-4" strokeWidth={1.75} /> Settings
            </Link>
            <Link href="/app/billing" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <CreditCard className="size-4 text-fg-4" strokeWidth={1.75} /> Billing
            </Link>
            <button type="button" role="menuitem" className={item} onClick={signOut} disabled={leaving}>
              <LogOut className="size-4 text-fg-4" strokeWidth={1.75} /> {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
