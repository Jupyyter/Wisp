"use client";

/**
 * Which tab of the account popup is open, if any. A tiny store outside React
 * so the profile menu, buttons on pages and links can all open the one popup
 * that is mounted in the app layout.
 */
export type AccountTab = "account" | "billing" | "usage";

export type AccountState = { open: boolean; tab: AccountTab; preselect: "free" | "pro" | null; checkout: string | null };

export const CLOSED_ACCOUNT: AccountState = { open: false, tab: "account", preselect: null, checkout: null };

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
export function openAccount(tab: AccountTab = "account", extra: Partial<Pick<AccountState, "preselect" | "checkout">> = {}) {
  update({ open: true, tab, preselect: extra.preselect ?? null, checkout: extra.checkout ?? null });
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
