import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";

/** Top bar shared by the public pages (landing, docs, auth, demo). */
export function SiteHeader({ variant = "marketing" }: { variant?: "marketing" | "minimal" }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Wisp home">
          <Logo />
        </Link>
        {variant === "marketing" && (
          <nav className="hidden items-center gap-7 text-sm text-fg-2 md:flex">
            <Link href="/#features" className="transition-colors hover:text-fg">Features</Link>
            <Link href="/#how" className="transition-colors hover:text-fg">How it works</Link>
            <Link href="/#pricing" className="transition-colors hover:text-fg">Pricing</Link>
            <Link href="/docs" className="transition-colors hover:text-fg">API</Link>
          </nav>
        )}
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {variant === "marketing" && (
            <>
              <Link href="/login" className={buttonClass({ variant: "ghost", size: "sm" })}>
                Sign in
              </Link>
              <Link href="/signup" className={buttonClass({ size: "sm" })}>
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
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-fg-3 md:flex-row">
        <Logo />
        <p>Built with Next.js, PostgreSQL + pgvector and a Go ingestion worker.</p>
      </div>
    </footer>
  );
}
