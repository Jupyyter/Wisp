import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { planOf } from "@/lib/billing";
import { requireUser } from "@/lib/session";

/**
 * Pages that belong to the person rather than to one project: all projects
 * and a new project. A slim bar on the night frame, and the page as one stage
 * under it — sized to the window like the dashboard, so it scrolls inside its
 * frame.
 */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-frame md:px-2.5 md:pb-2.5">
      {/* Same side padding and width as the page below, so the logo lines up with the content. */}
      <header className="on-frame shrink-0 px-4 text-frame-fg sm:px-6 md:px-10">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4">
          <Link href="/app" aria-label="Open my project" className="-ml-1 rounded-full">
            <Logo tone="frame" />
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href="/app/projects"
              className="hidden h-9 items-center rounded-full px-3.5 text-sm text-frame-fg-2 transition-colors hover:bg-frame-2 hover:text-frame-fg sm:flex"
            >
              Projects
            </Link>
            <ThemeToggle tone="frame" />
            <Suspense fallback={<div className="size-9 animate-pulse rounded-full bg-frame-2" />}>
              <Menu />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-t-3xl bg-bg md:rounded-4xl">
        <main id="stage" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-8 sm:px-6 md:px-10 md:py-12">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

async function Menu() {
  const user = await requireUser();
  const plan = await planOf(user.id);
  return <UserMenu name={user.name} email={user.email} image={user.image ?? null} plan={plan} variant="bar" />;
}
