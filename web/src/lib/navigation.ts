import type { PlanId } from "@/lib/plans";

/**
 * Full page load to an internal path.
 *
 * Normal navigation goes through the Next.js router, which keeps prefetched
 * pages and component state around so going back is instant. That is exactly
 * wrong when the session changes (sign in, sign out, password reset): whatever
 * the router kept belongs to the previous session — an open account menu, a
 * page rendered for another user — and must not carry over. A real page load
 * starts from a clean slate.
 */
export function reloadTo(path: string) {
  window.location.assign(path);
}

/** Pages a sign-in may continue to: the dashboard, or the invite link that sent the person here. */
export function isSafeNext(next: string | null | undefined): next is string {
  return Boolean(next && (next === "/app" || next.startsWith("/app/") || next.startsWith("/app?") || /^\/invite\/[a-z0-9]+$/.test(next)));
}

/** Where to go once signed in: back to the invite (or page) that sent the person here, else into the app. */
export function landing(next: string | null | undefined, plan: PlanId = "free") {
  if (isSafeNext(next)) return next;
  // Someone who picked Pro on the pricing page lands on the Billing tab of the account popup, with Pro ready to confirm.
  return plan === "pro" ? "/app?account=billing&plan=pro" : "/app";
}
