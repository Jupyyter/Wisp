import Link from "next/link";
import { SiteAccount, SitePanel, type SitePage } from "@/components/site-panel";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { currentPerson } from "@/lib/person";

/**
 * The public pages: the same wallpaper and painted menu as the dashboard, but
 * the page itself scrolls and the menu stays. On phones the menu is a bar at
 * the bottom.
 */
export function SiteShell({ page, children }: { page: SitePage; children: React.ReactNode }) {
  // Not awaited: the page itself is prerendered, and the menu fills in who is signed in.
  const person = currentPerson();
  return (
    <div className="wallpaper wallpaper-fixed flex min-h-dvh flex-1 flex-col px-[var(--edge)] [--edge:0.75rem] sm:[--edge:1rem] lg:flex-row lg:items-start lg:gap-5 lg:py-5 lg:[--edge:max(1.25rem,calc((100vw-98rem)/2))]">
      <header className="flex h-16 shrink-0 items-center justify-between px-1.5 lg:hidden">
        <Link href="/" aria-label="Wisp home" className="rounded-xl">
          <Logo />
        </Link>
        <span className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <SiteAccount person={person} />
        </span>
      </header>
      <SitePanel page={page} person={person} />
      <div className="flex min-w-0 flex-1 flex-col pb-28 lg:pb-0">
        {children}
        <footer className="px-2 pb-4 pt-10 text-[15px] text-fg-2 lg:pb-3">Wisp is built with Next.js, PostgreSQL with pgvector, and an ingestion worker in Go.</footer>
      </div>
    </div>
  );
}

/** Sign-in, sign-up, invite and password pages: one card in the middle of the wallpaper. */
export function SmallShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="wallpaper wallpaper-fixed flex min-h-dvh flex-1 flex-col items-center justify-center px-4 py-8">
      <header className="mb-6">
        <Link href="/" aria-label="Wisp home" className="block rounded-xl">
          <Logo className="text-[1.75rem] [&_svg]:size-9" />
        </Link>
      </header>
      <main className="w-full max-w-[29rem] rounded-4xl bg-bg p-6 text-fg shadow-card sm:p-10">{children}</main>
      <footer className="mt-5">
        <ThemeToggle className="bg-bg shadow-soft hover:bg-brand-soft" />
      </footer>
    </div>
  );
}
