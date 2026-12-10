"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AppWindow,
  ArrowLeft,
  BookOpenText,
  Bot,
  ChevronRight,
  Inbox,
  KeyRound,
  MessageSquareText,
  Settings,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ProjectTile } from "@/components/app/project-tile";
import { UserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { settingsFor, type Role, type SettingsCategory } from "@/lib/permissions";
import type { PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean; inbox?: boolean };

const SETTINGS_ICONS: Record<SettingsCategory, LucideIcon> = {
  general: SlidersHorizontal,
  assistant: Bot,
  widget: AppWindow,
  api: KeyRound,
  members: Users,
};

function mainItems(base: string): NavItem[] {
  return [
    { href: `${base}/knowledge`, label: "Knowledge base", icon: BookOpenText },
    { href: `${base}/playground`, label: "Playground", icon: MessageSquareText },
    { href: `${base}/inbox`, label: "Inbox", icon: Inbox, inbox: true },
  ];
}

function isActive(pathname: string | null, href: string, exact?: boolean) {
  if (!pathname) return false;
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export type NavProject = { id: string; slug: string; name: string; role: Role; image: string | null; accentColor: string };

export type AppNavProps = {
  /** The project being viewed; null when the address doesn't match one of yours. */
  project: NavProject | null;
  handoffCount?: number;
  user?: { name: string; email: string; image?: string | null; plan: PlanId };
};

/** Static shell used as the Suspense fallback (no hooks, so it can prerender). */
export function AppNavShell() {
  return (
    <>
      <aside className="on-frame hidden h-full w-[15.5rem] shrink-0 flex-col text-frame-fg md:flex" aria-busy="true">
        <div className="flex h-14 select-none items-center px-4">
          <Logo tone="frame" />
        </div>
        <div className="px-2 pb-3 pt-1">
          <div className="h-9 animate-pulse rounded-full bg-frame-2/70" />
        </div>
        <div className="space-y-2 px-2 py-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-full bg-frame-2/50" />
          ))}
        </div>
      </aside>
      <div className="on-frame h-[6.75rem] md:hidden" />
    </>
  );
}

/**
 * The dashboard's navigation, drawn on the night frame around the stage:
 * a rail on the left from tablet width up, a top bar with scrolling rows of
 * links on phones. The project sits at the top, with an arrow back to all
 * projects (where you switch); the person's own menu is at the foot; Project
 * settings opens (and closes) a list of its pages.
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

/** ← and the project: its picture and name, as plain text. The arrow goes all the way back to the projects page. */
function ProjectHeader({ project, compact = false }: { project: NavProject | null; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <Link
        href="/app/projects"
        aria-label="All projects"
        title="All projects"
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-frame-fg-2 transition-colors hover:bg-frame-2 hover:text-frame-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
      >
        <ArrowLeft className="size-[18px]" strokeWidth={1.75} />
      </Link>
      {project ? (
        <div className="flex min-w-0 items-center gap-2.5">
          <ProjectTile name={project.name} image={project.image} color={project.accentColor} className={cn("rounded-[0.6rem] text-[13px]", compact ? "size-7" : "size-8")} />
          <span className="truncate text-[15px] font-[600] text-frame-fg" title={project.name}>
            {project.name}
          </span>
        </div>
      ) : (
        <span className="truncate text-sm text-frame-fg-2">All projects</span>
      )}
    </div>
  );
}

function AppNavFrame({ pathname, project, handoffCount = 0, user }: AppNavProps & { pathname: string | null }) {
  const base = project ? `/app/${project.slug}` : null;
  const items = base ? mainItems(base) : [];
  const categories = project ? settingsFor(project.role) : [];
  const settingsBase = base ? `${base}/settings` : null;
  const inSettings = Boolean(settingsBase && pathname && (pathname === settingsBase || pathname.startsWith(`${settingsBase}/`)));

  // The Settings group opens by itself when a settings page is opened; the
  // Settings row itself only opens and closes the list, it never navigates.
  const [open, setOpen] = useState(inSettings);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    if (inSettings) setOpen(true);
  }

  // On phones the links scroll sideways: bring the current one into view after each navigation.
  const strip = useRef<HTMLElement>(null);
  const subStrip = useRef<HTMLElement>(null);
  useEffect(() => {
    for (const el of [strip.current, subStrip.current]) {
      el?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    }
  }, [pathname]);

  return (
    <>
      {/* Rail: tablet and up */}
      <aside className="on-frame hidden h-full w-[15.5rem] shrink-0 flex-col text-frame-fg md:flex">
        <div className="flex h-14 cursor-default select-none items-center px-4">
          <Logo tone="frame" />
        </div>
        <div className="px-2 pb-3 pt-1">
          <ProjectHeader project={project} />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-2" aria-label="Project">
          {items.map((item) => {
            const active = isActive(pathname, item.href, item.exact);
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
                {item.inbox && <HandoffCount n={handoffCount} />}
              </Link>
            );
          })}

          {settingsBase && (
            <div>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="settings-categories"
                className={cn(
                  "flex h-10 w-full items-center gap-3 rounded-full pl-3.5 pr-3 text-left text-[15px] transition-colors",
                  inSettings ? "font-[550] text-frame-fg hover:bg-frame-2/60" : "text-frame-fg-2 hover:bg-frame-2/60 hover:text-frame-fg",
                )}
              >
                <Settings className={cn("size-[18px]", inSettings ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
                <span className="flex-1">Project settings</span>
                <ChevronRight className={cn("size-4 text-frame-fg-3 transition-transform duration-200", open && "rotate-90")} aria-hidden />
              </button>
              {open && (
                <ul id="settings-categories" className="relative ml-[1.45rem] mt-1 space-y-0.5 border-l border-frame-line pb-1 pl-2.5">
                  {categories.map((c) => {
                    const href = `${settingsBase}/${c.id}`;
                    const active = isActive(pathname, href);
                    const Icon = SETTINGS_ICONS[c.id];
                    return (
                      <li key={c.id} className="relative">
                        {active && <span className="absolute -left-[11.5px] top-1.5 h-6 w-[2px] rounded-full bg-frame-accent" aria-hidden />}
                        <Link
                          href={href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex h-9 items-center gap-2.5 rounded-full px-3 text-[14px] transition-colors",
                            active ? "bg-frame-2 font-[550] text-frame-fg" : "text-frame-fg-2 hover:bg-frame-2/60 hover:text-frame-fg",
                          )}
                        >
                          <Icon className={cn("size-4", active ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
                          {c.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </nav>

        <div className="flex items-center gap-1 px-2 pb-2 pt-2">
          {user ? <UserMenu {...user} variant="rail" /> : <div className="h-12 flex-1 animate-pulse rounded-full bg-frame-2" />}
          <ThemeToggle tone="frame" placement="up" />
        </div>
      </aside>

      {/* Phones: top bar and scrolling rows of links */}
      <div className="on-frame shrink-0 text-frame-fg md:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-3">
          <ProjectHeader project={project} compact />
          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle tone="frame" />
            {user ? <UserMenu {...user} variant="bar" /> : <div className="size-9 animate-pulse rounded-full bg-frame-2" />}
          </div>
        </div>
        {base && (
          <nav ref={strip} className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none]" aria-label="Project">
            {items.map((item) => {
              const active = isActive(pathname, item.href, item.exact);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm transition-colors",
                    active ? "bg-frame-2 font-[550] text-frame-fg" : "text-frame-fg-2 hover:text-frame-fg",
                  )}
                >
                  <item.icon className={cn("size-4", active ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
                  {item.label}
                  {item.inbox && <HandoffCount n={handoffCount} />}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-current={inSettings ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm transition-colors",
                inSettings || open ? "bg-frame-2 font-[550] text-frame-fg" : "text-frame-fg-2 hover:text-frame-fg",
              )}
            >
              <Settings className={cn("size-4", inSettings ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
              Project settings
              <ChevronRight className={cn("size-3.5 text-frame-fg-3 transition-transform duration-200", open && "rotate-90")} aria-hidden />
            </button>
          </nav>
        )}
        {base && open && (
          <nav ref={subStrip} className="-mt-1 flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none]" aria-label="Project settings">
            {categories.map((c) => {
              const href = `${settingsBase}/${c.id}`;
              const active = isActive(pathname, href);
              return (
                <Link
                  key={c.id}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-8 shrink-0 items-center rounded-full border px-3 text-[13px] transition-colors",
                    active ? "border-frame-accent font-[550] text-frame-fg" : "border-frame-line text-frame-fg-2 hover:text-frame-fg",
                  )}
                >
                  {c.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </>
  );
}
