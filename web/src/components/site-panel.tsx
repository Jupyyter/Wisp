"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useState } from "react";
import { Code, CodeXml, CreditCard, Headset, House, LogIn, Route } from "lucide-react";
import { UserMenu } from "@/components/app/user-menu";
import { ChatbotsIcon } from "@/components/chatbot-picture";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { DOCS_SECTIONS } from "@/lib/docs-sections";
import type { Person } from "@/lib/person";
import { cn } from "@/lib/utils";

export type SitePage = "home" | "docs" | "none";

/** The landing page's sections, in order. */
const HOME_SECTIONS = [
  { id: "start", label: "Overview", short: "Overview", icon: House },
  { id: "how", label: "How it works", short: "How", icon: Route },
  { id: "handover", label: "With your team", short: "Team", icon: Headset },
  { id: "api", label: "For developers", short: "API", icon: Code },
  { id: "pricing", label: "Pricing", short: "Pricing", icon: CreditCard },
] as const;

const ROW = "flex items-center gap-3 rounded-xl px-3 text-[15px] transition-colors";
const IDLE = "font-[480] text-frame-fg-2 hover:bg-white/10 hover:text-frame-fg";
const ON = "bg-pill font-[620] text-pill-fg shadow-soft";

/** The section on screen: the last one whose top has passed the upper third of the window. */
function useSection(ids: readonly string[]) {
  const [current, setCurrent] = useState(ids[0] ?? "");
  useEffect(() => {
    if (ids.length === 0) return;
    let frame = 0;
    const look = () => {
      let now = ids[0];
      for (const id of ids) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight / 3) now = id;
      // At the very end of the page the last section counts, however short it is.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && window.scrollY > 0) now = ids[ids.length - 1];
      setCurrent(now);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ids]);
  return current;
}

/** Whether the page's own main button (marked data-main-action) is out of sight. Then the menu offers the same. */
function useMainActionGone(page: SitePage) {
  const [gone, setGone] = useState(page !== "home");
  useEffect(() => {
    const button = document.querySelector("[data-main-action]");
    if (!button) return;
    const observer = new IntersectionObserver(([e]) => setGone(!e.isIntersecting));
    observer.observe(button);
    return () => observer.disconnect();
  }, []);
  return gone;
}

const HOME_IDS = HOME_SECTIONS.map((s) => s.id);
const DOCS_IDS = DOCS_SECTIONS.map(([id]) => id);
const NO_IDS: string[] = [];

/**
 * Who is signed in, null for a visitor. It is known a moment after the page is
 * there, so what depends on it waits behind a Suspense boundary that stays
 * empty: "Sign in" must not show, however briefly, to someone who already is.
 */
type WhoIsIt = { person: Promise<Person | null> };

/** The main button on the panel: back to the dashboard, or for a visitor what the page offers. */
function MainAction({ person, offer }: WhoIsIt & { offer: boolean }) {
  const signedIn = use(person) !== null;
  if (!signedIn && !offer) return null;
  return (
    <Link href={signedIn ? "/app" : "/signup"} className={buttonClass({ variant: "light", className: "mb-2 h-12 animate-fade-in" })}>
      {signedIn ? "Go to my chatbots" : "Create your chatbot"}
    </Link>
  );
}

/** The foot of the panel: the person's own menu, as in the dashboard. */
function PanelAccount({ person }: WhoIsIt) {
  const user = use(person);
  if (user) return <UserMenu {...user} variant="panel" away />;
  return (
    <Link href="/login" className={cn(ROW, "h-11 flex-1 font-[580] text-frame-fg hover:bg-white/15")}>
      <LogIn className="size-5 shrink-0" strokeWidth={2} aria-hidden /> Sign in
    </Link>
  );
}

/** Phones: the same menu at the top of the screen, as in the dashboard. A visitor signs in from the bar at the bottom. */
export function SiteAccount({ person }: WhoIsIt) {
  return (
    <Suspense fallback={null}>
      <RoundAccount person={person} />
    </Suspense>
  );
}

function RoundAccount({ person }: WhoIsIt) {
  const user = use(person);
  return user && <UserMenu {...user} variant="round" away />;
}

/** One place in the phone's bar. */
function Tab({ href, label, icon, current }: { href: string; label: string; icon: React.ReactNode; current?: "page" | "location" }) {
  return (
    <Link
      href={href}
      aria-current={current}
      className={cn("flex h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] leading-none transition-colors", current ? ON : "font-[480] text-frame-fg-2")}
    >
      {icon}
      {label}
    </Link>
  );
}

function AccountTab({ person }: WhoIsIt) {
  return use(person) ? (
    <Tab href="/app" label="Chatbots" icon={<ChatbotsIcon />} />
  ) : (
    <Tab href="/login" label="Sign in" icon={<LogIn className="size-5" strokeWidth={2} aria-hidden />} />
  );
}

/** The menu of the public pages. It says which section is on screen; in the API reference its sections are a folder, like a chatbot's pages are in the dashboard. */
export function SitePanel({ page, person }: { page: SitePage } & WhoIsIt) {
  const section = useSection(page === "home" ? HOME_IDS : page === "docs" ? DOCS_IDS : NO_IDS);
  const offer = useMainActionGone(page);
  const home = page === "home";

  return (
    <>
      {/* While the person's menu is open the panel lies above the page: on narrow windows the menu is wider than the panel. */}
      <aside className="on-frame wallpaper sticky top-5 hidden h-[calc(100dvh-2.5rem)] has-[[role=menu]]:z-30 w-60 shrink-0 flex-col rounded-4xl bg-frame p-3 text-frame-fg shadow-card lg:flex xl:w-[17.5rem]">
        <Link href="/" aria-label="Wisp home" className="flex h-14 items-center self-start rounded-xl px-2.5">
          <Logo tone="frame" />
        </Link>
        <nav className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-3" aria-label="Site">
          <ul className="space-y-0.5">
            {HOME_SECTIONS.filter((s) => home || s.id === "start" || s.id === "pricing").map((s) => {
              const on = home && s.id === section;
              return (
                <li key={s.id}>
                  <Link href={s.id === "start" ? "/" : `/#${s.id}`} aria-current={on ? "location" : undefined} className={cn(ROW, "h-[2.625rem]", on ? ON : IDLE)}>
                    <s.icon className="size-5 shrink-0" strokeWidth={2} aria-hidden />
                    {s.label}
                  </Link>
                </li>
              );
            })}
            <li>
              {page === "docs" ? (
                <div className="rounded-3xl bg-frame-2 p-1.5">
                  <p className="flex h-11 items-center gap-3 px-2.5 text-[15px] font-[620] text-frame-fg">
                    <CodeXml className="size-5 shrink-0" strokeWidth={2} aria-hidden /> API reference
                  </p>
                  <ul aria-label="On this page">
                    {DOCS_SECTIONS.map(([id, label]) => (
                      <li key={id}>
                        <a href={`#${id}`} aria-current={id === section ? "location" : undefined} className={cn(ROW, "h-10", id === section ? ON : IDLE)}>
                          {label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Link href="/docs" className={cn(ROW, "h-[2.625rem]", IDLE)}>
                  <CodeXml className="size-5 shrink-0" strokeWidth={2} aria-hidden />
                  API reference
                </Link>
              )}
            </li>
          </ul>
        </nav>
        <Suspense fallback={null}>
          <MainAction person={person} offer={offer} />
        </Suspense>
        <div className="flex items-center gap-1 rounded-2xl bg-frame-2 p-1.5">
          <Suspense fallback={<span className="flex-1" />}>
            <PanelAccount person={person} />
          </Suspense>
          <ThemeToggle tone="frame" className="size-11" />
        </div>
      </aside>

      <nav className="on-frame wallpaper fixed inset-x-3 bottom-3 z-30 flex gap-0.5 rounded-3xl bg-frame p-1.5 text-frame-fg shadow-pop lg:hidden" aria-label="Site">
        {(home
          ? HOME_SECTIONS.filter((s) => s.id !== "handover" && s.id !== "api").map((s) => ({ href: s.id === "start" ? "/" : `/#${s.id}`, label: s.short, Icon: s.icon, on: s.id === section }))
          : [
              { href: "/", label: "Overview", Icon: House, on: false },
              { href: "/#pricing", label: "Pricing", Icon: CreditCard, on: false },
            ]
        )
          .concat([{ href: "/docs", label: "API", Icon: CodeXml, on: page === "docs" }])
          .map(({ href, label, Icon, on }) => (
            <Tab key={label} href={href} label={label} icon={<Icon className="size-5" strokeWidth={2} aria-hidden />} current={on ? (page === "docs" ? "page" : "location") : undefined} />
          ))}
        <Suspense fallback={<span className="flex-1" />}>
          <AccountTab person={person} />
        </Suspense>
      </nav>
    </>
  );
}
