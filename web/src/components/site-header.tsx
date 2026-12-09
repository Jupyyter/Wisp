import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const navLink = "rounded-full px-3 py-1.5 transition-colors hover:bg-frame-2 hover:text-frame-fg";

/** Top bar shared by the public pages (landing, docs, auth). It sits on the night frame. */
export function SiteHeader({ variant = "marketing" }: { variant?: "marketing" | "minimal" }) {
  return (
    <header className="on-frame sticky top-0 z-30 bg-frame/90 text-frame-fg backdrop-blur-md">
      <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Wisp home" className="rounded-full">
          <Logo tone="frame" />
        </Link>
        {variant === "marketing" && (
          <nav className="hidden items-center gap-1 text-[15px] text-frame-fg-2 md:flex" aria-label="Site">
            <Link href="/#features" className={navLink}>
              Features
            </Link>
            <Link href="/#how" className={navLink}>
              How it works
            </Link>
            <Link href="/#pricing" className={navLink}>
              Pricing
            </Link>
            <Link href="/docs" className={navLink}>
              API
            </Link>
          </nav>
        )}
        <div className="flex items-center gap-0.5 sm:gap-1.5">
          <ThemeToggle tone="frame" />
          {variant === "marketing" && (
            <>
              <Link href="/login" className={buttonClass({ variant: "frame", size: "sm", className: "px-2.5 text-[15px] sm:px-3.5" })}>
                Sign in
              </Link>
              <Link href="/signup" className={buttonClass({ variant: "inverse", size: "sm", className: "h-9 px-4 text-sm" })}>
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-frame bg-frame text-frame-fg-2">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 border-t border-frame-line px-5 py-9 text-sm md:flex-row md:items-center">
        <Logo tone="frame" />
        <p>Built with Next.js, PostgreSQL + pgvector and a Go ingestion worker.</p>
      </div>
    </footer>
  );
}
