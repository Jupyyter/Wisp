"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, startTransition, use, useCallback, useMemo, useOptimistic } from "react";

/**
 * Where the person is, as the menu and the lists show it.
 *
 * Going from page to page shows no placeholder: the page that is open stays
 * until the next one is complete, usually a few hundredths of a second later.
 * What was clicked lights up at once, though. A <WayLink> tells where it leads
 * before that page is there, and useHere() answers with its address until the
 * router has caught up.
 *
 * Two contexts, so that a click only re-renders what shows where the person is
 * and not every link on the page.
 */
const To = createContext<string | null>(null);
const Go = createContext<((href: string) => void) | null>(null);

export function WayProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [to, setTo] = useOptimistic<string | null>(null);
  const go = useCallback(
    (href: string) =>
      startTransition(() => {
        setTo(href);
        router.push(href);
      }),
    [router, setTo],
  );
  return (
    <Go value={go}>
      <To value={to}>{children}</To>
    </Go>
  );
}

/** The address that is open or, right after a click, the one being opened. */
export function useHere() {
  const pathname = usePathname() ?? "";
  const params = useSearchParams();
  const to = use(To);
  return useMemo(() => {
    if (!to) return { pathname, params: new URLSearchParams(params ?? undefined) };
    const url = new URL(to, "http://here");
    return { pathname: url.pathname, params: url.searchParams };
  }, [to, pathname, params]);
}

/** A link inside the dashboard that lights up at the click (see above). Otherwise a normal <Link>. */
export function WayLink({ href, ...props }: Omit<React.ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
  const go = use(Go);
  return (
    <Link
      href={href}
      onNavigate={(e) => {
        if (!go) return;
        e.preventDefault();
        go(href);
      }}
      {...props}
    />
  );
}
