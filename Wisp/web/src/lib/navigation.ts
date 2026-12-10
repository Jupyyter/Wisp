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
