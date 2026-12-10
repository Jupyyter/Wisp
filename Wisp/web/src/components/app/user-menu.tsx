"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown, Gauge, LogOut, UserRound } from "lucide-react";
import { openAccount, type AccountTab } from "@/components/app/account-store";
import { authClient } from "@/lib/auth-client";
import { reloadTo } from "@/lib/navigation";
import { PLAN_CATALOG, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

/**
 * A person's picture (uploaded, or from Google or GitHub) or, without one,
 * their initial in a ring. Sized by the caller; on the frame by default.
 */
export function Avatar({ name, image, className }: { name: string; image?: string | null; className?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatars come from this server and from provider hosts; no need for next/image here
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
      {Array.from(name.trim())[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

/** Closes a popover on an outside click or Escape. */
export function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

/**
 * The person's own menu, on the night frame: the account popup (Account,
 * Billing and Usage live there) and signing out. Everything about a project
 * lives in the navigation, not here.
 *   variant="rail"  full row at the foot of the rail (name and plan); the menu opens upwards
 *   variant="bar"   avatar only, in a top bar; the menu opens downwards
 */
export function UserMenu({
  name,
  email,
  image,
  plan,
  variant = "rail",
}: {
  name: string;
  email: string;
  image?: string | null;
  plan: PlanId;
  variant?: "rail" | "bar";
}) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const planName = `${PLAN_CATALOG[plan].name} plan`;

  async function signOut() {
    setLeaving(true);
    await authClient.signOut().catch(() => {});
    // Back to the public home page (not the login form), as a full page load so
    // nothing rendered for this session stays around.
    reloadTo("/");
  }

  function show(tab: AccountTab) {
    setOpen(false);
    openAccount(tab);
  }

  const item = "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <div ref={ref} className={cn("relative", variant === "rail" && "min-w-0 flex-1")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Your account menu"
        className={cn(
          "flex items-center rounded-full transition-colors hover:bg-frame-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
          variant === "rail" ? "w-full gap-2.5 py-1.5 pl-1.5 pr-3 text-left" : "p-0",
          open && "bg-frame-2",
        )}
      >
        <Avatar name={name} image={image} />
        {variant === "rail" && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-[550] leading-tight text-frame-fg">{name}</span>
              <span className={cn("mt-0.5 block truncate text-xs leading-tight", plan === "pro" ? "font-[550] text-frame-accent" : "text-frame-fg-3")}>{planName}</span>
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
          </div>
          <div className="pt-1.5">
            <button type="button" role="menuitem" className={item} onClick={() => show("account")}>
              <UserRound className="size-4 text-fg-4" strokeWidth={1.75} /> Your account
            </button>
            <button type="button" role="menuitem" className={item} onClick={() => show("usage")}>
              <Gauge className="size-4 text-fg-4" strokeWidth={1.75} /> Usage
              <span className="ml-auto text-xs text-fg-4">{PLAN_CATALOG[plan].name}</span>
            </button>
            <button type="button" role="menuitem" className={item} onClick={signOut} disabled={leaving}>
              <LogOut className="size-4 text-fg-4" strokeWidth={1.75} /> {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
