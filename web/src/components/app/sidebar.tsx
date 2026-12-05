"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, CreditCard, Inbox, LayoutDashboard, MessageSquareText, Settings } from "lucide-react";
import { Logo } from "@/components/logo";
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

type SidebarProps = { handoffCount?: number; planName?: string };

/** Static shells used as Suspense fallbacks (no hooks, so they can prerender). */
export function SidebarShell() {
  return <SidebarFrame pathname={null} />;
}
export function MobileNavShell() {
  return <MobileNavFrame pathname={null} />;
}

export function Sidebar(props: SidebarProps) {
  return <SidebarFrame pathname={usePathname()} {...props} />;
}
export function MobileNav(props: SidebarProps) {
  return <MobileNavFrame pathname={usePathname()} {...props} />;
}

function HandoffCount({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="ml-auto rounded-full bg-warn-soft px-1.5 text-[11px] font-semibold text-warn-text ring-1 ring-inset ring-warn-line">
      {n}
    </span>
  );
}

function SidebarFrame({ pathname, handoffCount = 0, planName }: SidebarProps & { pathname: string | null }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-16 items-center px-5">
        <Link href="/app" aria-label="Dashboard">
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {NAV.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-brand-soft text-brand-text" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              <item.icon className={cn("size-4", active ? "text-brand-text" : "text-fg-4")} />
              {item.label}
              {item.href === "/app/conversations" && <HandoffCount n={handoffCount} />}
            </Link>
          );
        })}
      </nav>
      {planName && (
        <Link
          href="/app/billing"
          className="m-3 flex items-center justify-between rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-xs transition-colors hover:border-line-strong"
        >
          <span className="text-fg-3">
            Plan <span className="ml-1 font-semibold text-fg">{planName}</span>
          </span>
          <span className="font-medium text-brand-text">Adjust</span>
        </Link>
      )}
    </aside>
  );
}

/** Horizontal tab bar shown instead of the sidebar on small screens. */
function MobileNavFrame({ pathname, handoffCount = 0 }: SidebarProps & { pathname: string | null }) {
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-line bg-surface px-3 py-2 md:hidden">
      {NAV.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
              active ? "bg-brand-soft text-brand-text" : "text-fg-2 hover:bg-surface-2",
            )}
          >
            <item.icon className="size-3.5" />
            {item.label}
            {item.href === "/app/conversations" && <HandoffCount n={handoffCount} />}
          </Link>
        );
      })}
    </nav>
  );
}
