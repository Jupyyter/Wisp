"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { BookOpenText, CreditCard, Inbox, LayoutDashboard, MessageSquareText, Settings } from "lucide-react";
import { UserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/app/sources", label: "Knowledge base", icon: BookOpenText },
  { href: "/app/playground", label: "Playground", icon: MessageSquareText },
  { href: "/app/conversations", label: "Inbox", icon: Inbox },
  { href: "/app/billing", label: "Billing", icon: CreditCard },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string | null, item: (typeof NAV)[number]) {
  if (!pathname) return false;
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}

export type AppNavProps = {
  handoffCount?: number;
  planName?: string;
  /** Signed-in user; absent while the shell is still loading. */
  user?: { name: string; email: string; image?: string | null; workspace: string };
};

/** Static shell used as the Suspense fallback (no hooks, so it can prerender). */
export function AppNavShell() {
  return <AppNavFrame pathname={null} />;
}

/**
 * The dashboard's navigation, drawn on the night frame around the stage:
 * a rail on the left from tablet width up, a top bar with a scrolling row of
 * links on phones. Account and theme live at the foot of the rail, so the
 * stage keeps its full height for the work.
 */
export function AppNav(props: AppNavProps) {
  return <AppNavFrame pathname={usePathname()} {...props} />;
}

/** People waiting for a human: ember, the colour of everything a person has to do. */
function HandoffCount({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="ml-auto min-w-5 rounded-full bg-frame-human px-1.5 text-center text-[11px] font-bold leading-5 text-frame tabular-nums" title={`${n} waiting for a human`}>
      {n}
    </span>
  );
}

function AppNavFrame({ pathname, handoffCount = 0, planName, user }: AppNavProps & { pathname: string | null }) {
  // On phones the links scroll sideways: bring the current one into view after each navigation.
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <>
      {/* Rail: tablet and up */}
      <aside className="on-frame sticky top-2.5 hidden h-[calc(100dvh-1.25rem)] w-[15rem] shrink-0 flex-col text-frame-fg md:flex">
        <div className="flex h-16 items-center px-4">
          <Link href="/app" aria-label="Dashboard" className="rounded-full">
            <Logo tone="frame" />
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-full px-3.5 text-[15px] transition-colors",
                  active ? "bg-frame-2 font-[550] text-frame-fg" : "text-frame-fg-2 hover:bg-frame-2/60 hover:text-frame-fg",
                )}
              >
                <item.icon className={cn("size-[18px]", active ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
                {item.label}
                {item.href === "/app/conversations" && <HandoffCount n={handoffCount} />}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1.5 px-2 pb-2">
          <div className="flex items-center gap-1.5">
            {planName ? (
              <Link
                href="/app/billing"
                className="flex h-10 min-w-0 flex-1 items-center justify-between rounded-full border border-frame-line px-4 text-[13px] text-frame-fg-2 transition-colors hover:border-frame-fg-3 hover:text-frame-fg"
              >
                <span className="truncate">
                  <span className="font-[550] text-frame-fg">{planName}</span> plan
                </span>
                <span className="font-[550] text-frame-accent">Adjust</span>
              </Link>
            ) : (
              <div className="flex-1" />
            )}
            <ThemeToggle tone="frame" placement="up" />
          </div>
          {user ? <UserMenu {...user} variant="rail" /> : <div className="h-12 animate-pulse rounded-full bg-frame-2" />}
        </div>
      </aside>

      {/* Phones: top bar and a scrolling row of links */}
      <div className="on-frame text-frame-fg md:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <Link href="/app" aria-label="Dashboard" className="rounded-full">
            <Logo tone="frame" />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle tone="frame" />
            {user ? <UserMenu {...user} variant="bar" /> : <div className="size-9 animate-pulse rounded-full bg-frame-2" />}
          </div>
        </div>
        <nav ref={strip} className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none]" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm transition-colors",
                  active ? "bg-frame-2 font-[550] text-frame-fg" : "text-frame-fg-2 hover:text-frame-fg",
                )}
              >
                <item.icon className={cn("size-4", active ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
                {item.label}
                {item.href === "/app/conversations" && <HandoffCount n={handoffCount} />}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
