"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown, Gauge, LogOut, UserRound } from "lucide-react";
import { openAccount, type AccountTab } from "@/components/app/account-store";
import { authClient } from "@/lib/auth-client";
import { colourOf } from "@/lib/hue";
import { reloadTo } from "@/lib/navigation";
import { PLAN_CATALOG, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

/**
 * A person's picture (uploaded, or from Google or GitHub) or, without one,
 * their initial on a solid disc: in a colour of their own with a `seed`, such
 * as their email. Sized by the caller.
 */
export function Avatar({ name, image, seed, className }: { name: string; image?: string | null; seed?: string; className?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatars come from this server and from provider hosts; no need for next/image here
      <img src={image} alt="" referrerPolicy="no-referrer" className={cn("size-9 shrink-0 rounded-full object-cover", className)} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-[650]", seed ? "text-white" : "bg-brand text-brand-fg", className)}
      style={seed ? { background: colourOf(seed) } : undefined}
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
 * The person's own menu: the account popup (Profile, Billing and Usage live
 * there) and signing out. Everything about a chatbot lives in the navigation,
 * not here.
 *   variant="panel"  full row at the foot of the menu (name and plan); opens upwards
 *   variant="round"  the picture only, at the top of a phone's screen; opens downwards
 * The public pages show it too, with `away`: the account popup is part of the
 * dashboard, so from there it opens on the way in. The open menu also lies
 * lower there, over the button above it.
 */
export function UserMenu({
  name,
  email,
  image,
  plan,
  variant = "panel",
  away = false,
}: {
  name: string;
  email: string;
  image?: string | null;
  plan: PlanId;
  variant?: "panel" | "round";
  away?: boolean;
}) {
  const router = useRouter();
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
    if (away) router.push(`/app?account=${tab}`);
    else openAccount(tab);
  }

  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-fg transition-colors hover:bg-brand-soft hover:text-brand-text";

  return (
    <div ref={ref} className={cn("relative", variant === "panel" && "min-w-0 flex-1")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex items-center transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
          variant === "panel" ? "w-full gap-2.5 rounded-xl p-1.5 pr-2 text-left hover:bg-white/15" : "rounded-full",
          variant === "panel" && open && "bg-white/15",
        )}
      >
        <Avatar name={name} image={image} className={variant === "panel" ? "bg-pill text-pill-fg" : undefined} />
        <span className="sr-only">Your account menu</span>
        {variant === "panel" && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-[600] leading-tight text-frame-fg">{name}</span>
              <span className="mt-0.5 block truncate text-[13px] leading-tight text-frame-fg-2">{planName}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-frame-fg-2" />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            "popup on-stage absolute z-40 w-64 animate-fade-in rounded-3xl bg-bg p-2 text-fg shadow-pop",
            variant === "panel" ? cn("bottom-full -left-1.5", away ? "mb-2" : "mb-4") : "right-0 top-12",
          )}
        >
          <div className="border-b border-line px-3 pb-3 pt-2">
            <div className="truncate text-base font-[640] text-fg">{name}</div>
            <div className="truncate text-sm text-fg-3">{email}</div>
          </div>
          <div className="pt-2">
            <button type="button" role="menuitem" className={item} onClick={() => show("profile")}>
              <UserRound className="size-[18px]" strokeWidth={2} /> Your account
            </button>
            <button type="button" role="menuitem" className={item} onClick={() => show("usage")}>
              <Gauge className="size-[18px]" strokeWidth={2} /> Usage
              <span className="ml-auto text-sm text-fg-3">{PLAN_CATALOG[plan].name}</span>
            </button>
            <button type="button" role="menuitem" className={item} onClick={signOut} disabled={leaving}>
              <LogOut className="size-[18px]" strokeWidth={2} /> {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
