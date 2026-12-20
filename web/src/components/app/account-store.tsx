"use client";

import { addressBehind, closePopup, openPopup } from "@/components/app/popup-address";

/** The account popup: `?account=profile|billing|usage` on any page under /app (see popup-address.ts). */
export type AccountTab = "profile" | "billing" | "usage";

/** The tab an address asks for; null when the popup is closed. */
export function accountTab(params: Pick<URLSearchParams, "get">): AccountTab | null {
  const value = params.get("account");
  if (value === "profile" || value === "billing" || value === "usage") return value;
  return value === "account" ? "profile" : null; // the Profile tab's old name, still used by old links
}

/** Opens the account popup on a tab, or switches it to that tab when it is already open. */
export function openAccount(tab: AccountTab = "profile") {
  openPopup("account", tab);
}

export function closeAccount() {
  closePopup("account");
}

/** True when the browser's Back button leads to a page with the popup open. */
export function accountIsBehind() {
  const url = addressBehind();
  return url !== null && accountTab(url.searchParams) !== null;
}
