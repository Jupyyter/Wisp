"use client";

import { useEffect, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import { PageIcon } from "@/components/app/page-icon";
import { UserMenu } from "@/components/app/user-menu";
import { useHere, WayLink } from "@/components/app/way";
import { ChatbotPicture, ChatbotsIcon, type Look } from "@/components/chatbot-picture";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { chatbotHome, LAST_CHATBOT_COOKIE } from "@/lib/links";
import { pagesFor, type Role } from "@/lib/permissions";
import type { PlanId } from "@/lib/plans";
import { PAINT_KEY } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type NavChatbot = Look & { slug: string; name: string; role: Role; waiting: number };

type User = { name: string; email: string; image: string | null; plan: PlanId };

/**
 * --row and --sep: the height of a page's row, and of the "Settings" line
 * between the daily pages and the others. The pill is moved with them. Lower
 * on a laptop's low window, so the other chatbots still show below the open one.
 */
const PANEL =
  "on-frame wallpaper hidden w-60 shrink-0 flex-col rounded-4xl bg-frame p-3 text-frame-fg shadow-card [--row:2.625rem] [--sep:2.75rem] lg:flex xl:w-[17.5rem] [@media(max-height:52rem)]:[--row:2.25rem] [@media(max-height:52rem)]:[--sep:2.5rem]";
const ROW = "relative flex items-center gap-3 rounded-xl px-3 text-[15px] transition-colors";
const IDLE = "font-[480] text-frame-fg-2 hover:bg-white/10 hover:text-frame-fg";
/** The page you are on: the one light thing on the panel. */
const ON = "font-[620] text-pill-fg";
const PILL = "bg-pill shadow-soft";

/** The menu before it knows whose it is. */
export function NavigationShell() {
  return (
    <>
      <aside className={PANEL} aria-busy="true">
        <div className="flex h-14 select-none items-center px-2.5">
          <Logo tone="frame" />
        </div>
      </aside>
      <div className="h-14 shrink-0 lg:hidden" />
    </>
  );
}

/**
 * The navigation: a painted panel on the left. It is a tree with all chatbots
 * at its root (the home page). Each one is a folder, and the one that is open
 * has its pages inside. On phones and small tablets the pages are in a bar at
 * the bottom instead, under the thumb.
 *
 * The whole dashboard is painted in the open chatbot's colour. That happens
 * here, because the menu knows what is open and stays when the page changes.
 */
export function Navigation({ chatbots, user }: { chatbots: NavChatbot[]; user: User }) {
  const { pathname } = useHere();
  const [, , slug, page] = pathname.split("/"); // "", "app", chatbot, page, …
  const chatbot = chatbots.find((c) => c.slug === slug) ?? null;
  const home = !slug;
  const paint = chatbot && /^#[0-9a-f]{6}$/i.test(chatbot.accentColor) ? chatbot.accentColor : null;

  const opened = chatbot?.slug;
  useEffect(() => {
    // From here on the <style> below decides (see lib/theme.ts for the first moment of a page).
    document.documentElement.style.removeProperty("--paint");
    if (!opened) return;
    document.cookie = `${LAST_CHATBOT_COOKIE}=${opened}; path=/; max-age=31536000; samesite=lax`;
    try {
      if (paint) localStorage.setItem(PAINT_KEY, `${opened} ${paint}`);
    } catch {}
  }, [opened, paint]);

  useWarmPages(chatbot, page);

  return (
    <>
      {paint && <style>{`:root{--paint:${paint}}`}</style>}

      <aside className={PANEL}>
        <div className="flex h-14 cursor-default select-none items-center px-2.5">
          <Logo tone="frame" />
        </div>
        {/* Fades out at both ends, where more chatbots may follow. */}
        <nav
          className="-mx-1 -mt-2 min-h-0 flex-1 scroll-pb-7 scroll-pt-2 overflow-y-auto px-1 pb-5 pt-2 [mask-image:linear-gradient(transparent,#000_0.5rem,#000_calc(100%-1.5rem),transparent)]"
          aria-label="Chatbots"
        >
          <WayLink href="/app" aria-current={home ? "page" : undefined} className={cn(ROW, "h-11", home ? cn(ON, PILL) : cn(IDLE, "font-[560] text-frame-fg"))}>
            <ChatbotsIcon className="size-[1.375rem]" />
            Chatbots
          </WayLink>
          {chatbots.length > 0 && (
            <ul className="mt-1 space-y-1">
              {chatbots.map((c) => (
                <li key={c.slug}>{c === chatbot ? <OpenFolder chatbot={c} page={page} /> : <ClosedFolder chatbot={c} />}</li>
              ))}
            </ul>
          )}
        </nav>
        <div className="mt-2 flex items-center gap-1 rounded-2xl bg-frame-2 p-1.5">
          <UserMenu {...user} variant="panel" />
          <ThemeToggle tone="frame" className="size-10" />
        </div>
      </aside>

      <PhoneTop chatbot={chatbot} user={user} />
      {chatbot && <PhoneSettings chatbot={chatbot} page={page} />}
      {chatbot && <PhoneTabs chatbot={chatbot} page={page} />}
    </>
  );
}

/** People waiting for a person: yellow, the colour of everything that is about people. */
function Waiting({ n, className }: { n: number; className?: string }) {
  if (n <= 0) return null;
  const label = `${n} waiting for a person`;
  return (
    <span
      className={cn("ml-auto min-w-[1.375rem] shrink-0 rounded-full bg-human px-1.5 text-center text-xs font-[700] leading-[1.375rem] text-human-fg tabular-nums", className)}
      title={label}
      aria-label={label}
    >
      {n}
    </span>
  );
}

function ClosedFolder({ chatbot }: { chatbot: NavChatbot }) {
  return (
    <WayLink href={chatbotHome(chatbot.slug)} className={cn(ROW, IDLE, "group h-11 px-2")} title={chatbot.name}>
      <ChatbotPicture {...chatbot} className="size-[1.875rem] ring-[1.5px] ring-white/45" />
      <span className="truncate">{chatbot.name}</span>
      <Waiting n={chatbot.waiting} />
    </WayLink>
  );
}

/** The open chatbot: a folder inside the panel, with its pages in it. */
function OpenFolder({ chatbot, page }: { chatbot: NavChatbot; page: string | undefined }) {
  const pages = pagesFor(chatbot.role);
  const daily = pages.filter((p) => !p.settings);
  const settings = pages.filter((p) => p.settings);
  const at = pages.findIndex((p) => p.id === page);

  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const row = (p: (typeof pages)[number]) => (
    <li key={p.id}>
      <WayLink
        href={`/app/${chatbot.slug}/${p.id}`}
        aria-current={p.id === page ? "page" : undefined}
        className={cn(ROW, "h-(--row)", p.id === page ? ON : IDLE)}
      >
        <PageIcon page={p.id} />
        {p.label}
        {p.id === "inbox" && <Waiting n={chatbot.waiting} />}
      </WayLink>
    </li>
  );

  return (
    <div ref={box} className="animate-fade-in rounded-3xl bg-frame-2 p-1.5">
      <WayLink href={chatbotHome(chatbot.slug)} className="group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-white/10" title={chatbot.name}>
        <ChatbotPicture {...chatbot} className="size-11 ring-2 ring-white/85" />
        <span className="line-clamp-2 min-w-0 text-[17px] font-[640] leading-[1.15] tracking-[-0.01em] text-frame-fg [overflow-wrap:anywhere]">{chatbot.name}</span>
      </WayLink>

      <div className="relative mt-1.5">
        {at !== -1 && (
          <span
            aria-hidden
            className={cn("absolute inset-x-0 h-(--row) rounded-xl transition-[top] duration-200 ease-out", PILL)}
            style={{ top: `calc(${at} * var(--row) + ${at >= daily.length ? "var(--sep)" : "0px"})` }}
          />
        )}
        <ul>{daily.map(row)}</ul>
        <h2 className="flex h-(--sep) items-end gap-3 px-3 pb-2 text-[13px] font-[560] text-frame-fg-2" id="menu-settings">
          <span className="flex w-full items-center gap-2 border-t border-frame-line pt-2.5">
            <SlidersHorizontal className="size-4" strokeWidth={2.25} aria-hidden /> Settings
          </span>
        </h2>
        <ul aria-labelledby="menu-settings">{settings.map(row)}</ul>
      </div>
    </div>
  );
}

/** Phones: whose pages these are, and the person's own menu. Moving around is at the bottom. */
function PhoneTop({ chatbot, user }: { chatbot: NavChatbot | null; user: User }) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-1 lg:hidden">
      {chatbot ? (
        <span className="flex min-w-0 items-center gap-2.5">
          <ChatbotPicture {...chatbot} className="size-8" />
          <span className="truncate text-[17px] font-[640] text-fg">{chatbot.name}</span>
        </span>
      ) : (
        <Logo className="select-none" />
      )}
      <span className="flex shrink-0 items-center gap-1">
        <ThemeToggle />
        <UserMenu {...user} variant="round" />
      </span>
    </header>
  );
}

/** Phones, on one of the settings pages: the others, in a row that scrolls. */
function PhoneSettings({ chatbot, page }: { chatbot: NavChatbot; page: string | undefined }) {
  const settings = pagesFor(chatbot.role).filter((p) => p.settings);
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    row.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [page]);
  if (settings.length < 2 || !settings.some((p) => p.id === page)) return null;
  return (
    <nav ref={row} className="mb-2.5 flex shrink-0 gap-1 overflow-x-auto rounded-2xl bg-bg p-1 shadow-card [scrollbar-width:none] lg:hidden" aria-label="Settings">
      {settings.map((p) => (
        <WayLink
          key={p.id}
          href={`/app/${chatbot.slug}/${p.id}`}
          aria-current={p.id === page ? "page" : undefined}
          className={cn(
            "flex h-10 flex-1 shrink-0 items-center justify-center rounded-xl px-3.5 text-[15px] transition-colors",
            p.id === page ? "bg-brand font-[620] text-brand-fg shadow-soft" : "font-[480] text-fg-2",
          )}
        >
          {p.label}
        </WayLink>
      ))}
    </nav>
  );
}

function PhoneTabs({ chatbot, page }: { chatbot: NavChatbot; page: string | undefined }) {
  const pages = pagesFor(chatbot.role);
  const settings = pages.filter((p) => p.settings);
  const tabs = [
    { key: "home", href: "/app", label: "Chatbots", icon: <ChatbotsIcon />, on: false },
    ...pages
      .filter((p) => !p.settings)
      .map((p) => ({ key: p.id, href: `/app/${chatbot.slug}/${p.id}`, label: p.short ?? p.label, icon: <PageIcon page={p.id} />, on: p.id === page })),
    { key: "settings", href: `/app/${chatbot.slug}/${settings[0].id}`, label: "Settings", icon: <SlidersHorizontal className="size-5" aria-hidden />, on: settings.some((p) => p.id === page) },
  ];
  return (
    <nav className="on-frame wallpaper order-last mb-2.5 mt-2.5 flex shrink-0 gap-0.5 rounded-3xl bg-frame p-1.5 shadow-card lg:hidden" aria-label={chatbot.name}>
      {tabs.map((t) => (
        <WayLink
          key={t.key}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={cn(
            "relative flex h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] leading-none transition-colors",
            t.on ? cn("font-[620] text-pill-fg", PILL) : "font-[480] text-frame-fg-2",
          )}
        >
          {t.icon}
          <span className="max-w-full truncate">{t.label}</span>
          {t.key === "inbox" && <Waiting n={chatbot.waiting} className="absolute right-[calc(50%-1.5rem)] top-1 min-w-[1.125rem] px-1 text-[10px] leading-[1.125rem]" />}
        </WayLink>
      ))}
    </nav>
  );
}

/**
 * Only in development, where a page is compiled when it is first asked for:
 * once things are quiet, asks for the chatbot's pages one after the other, so
 * the first click doesn't have to wait for that. Once is enough, whatever the
 * chatbot: they share the code. Production has everything ready.
 */
function useWarmPages(chatbot: NavChatbot | null, page: string | undefined) {
  const slug = chatbot?.slug;
  const role = chatbot?.role;
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || !slug || !role) return;
    if (page) warm.add(page);
    const cold = pagesFor(role).filter((p) => !warm.has(p.id));
    const stop = new AbortController();
    const quiet = setTimeout(async () => {
      for (const p of cold) {
        const ok = await fetch(`/app/${slug}/${p.id}`, { signal: stop.signal }).then((r) => r.text()).catch(() => null);
        if (ok === null) return;
        warm.add(p.id);
      }
    }, 1200);
    return () => {
      clearTimeout(quiet);
      stop.abort();
    };
  }, [slug, role, page]);
}
const warm = new Set<string>();
