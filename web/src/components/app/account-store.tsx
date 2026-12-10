"use client";

/**
 * Which tab of the account popup is open, if any. A tiny store outside React
 * so the profile menu, buttons on pages and links can all open the one popup
 * that is mounted in the app layout.
 */
export type AccountTab = "profile" | "billing" | "usage";

/** `checkout` and `card` carry what Stripe reported when it sent the browser back (success, cancelled…). */
export type AccountState = { open: boolean; tab: AccountTab; checkout: string | null; card: string | null };

export const CLOSED_ACCOUNT: AccountState = { open: false, tab: "profile", checkout: null, card: null };

let state: AccountState = CLOSED_ACCOUNT;
const listeners = new Set<() => void>();

function update(next: AccountState) {
  state = next;
  for (const l of listeners) l();
}

export function subscribeAccount(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function readAccount() {
  return state;
}

/** Opens the account popup on a tab (from the profile menu, a link, a button…). */
export function openAccount(tab: AccountTab = "profile", extra: Partial<Pick<AccountState, "checkout" | "card">> = {}) {
  update({ open: true, tab, checkout: extra.checkout ?? null, card: extra.card ?? null });
}

export function closeAccount() {
  update(CLOSED_ACCOUNT);
}

/** A text button that opens the account popup on a tab. Usable from server components. */
export function OpenAccount({ tab, className, children }: { tab: AccountTab; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => openAccount(tab)}>
      {children}
    </button>
  );
}
