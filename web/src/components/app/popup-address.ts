"use client";

/**
 * Popups that belong to the address: `?account=billing` or `?new=chatbot` on
 * the page that is open means "this page, with that popup over it". Opening
 * one adds a step to the browser's history, so Back closes it, and coming
 * Back from a page it led to finds it open where it was left. Next.js keeps
 * useSearchParams() in step with history.pushState / replaceState, so a popup
 * only has to read the address.
 */

/** The part of the Navigation API used here. Browsers without it only lose the refinement in closePopup. */
type HistoryEntry = { key: string; url: string | null; index: number };
type NavigationApi = { currentEntry: HistoryEntry | null; entries(): HistoryEntry[] };
const navigationApi = () => (window as unknown as { navigation?: NavigationApi }).navigation;

/** The history entry that opening a popup added, so closing it can step back instead of leaving a copy of the page behind. */
let added: string | null = null;

/** Opens the popup `name`, or changes its value when it is already open (which is not a step of its own). */
export function openPopup(name: string, value: string) {
  const url = new URL(window.location.href);
  const alreadyOpen = url.searchParams.has(name);
  url.searchParams.set(name, value);
  if (alreadyOpen) {
    window.history.replaceState(null, "", url);
  } else {
    window.history.pushState(null, "", url);
    added = navigationApi()?.currentEntry?.key ?? null;
  }
}

export function closePopup(name: string) {
  if (added !== null && added === navigationApi()?.currentEntry?.key) {
    window.history.back();
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete(name);
  window.history.replaceState(null, "", url);
}

/** The address the browser's Back button leads to, when it is known. */
export function addressBehind(): URL | null {
  const nav = navigationApi();
  const previous = nav?.currentEntry ? nav.entries()[nav.currentEntry.index - 1] : null;
  return previous?.url ? new URL(previous.url) : null;
}
