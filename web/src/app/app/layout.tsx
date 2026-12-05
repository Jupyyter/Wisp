import { Suspense } from "react";
import Link from "next/link";
import { and, count, eq } from "drizzle-orm";
import { MobileNav, MobileNavShell, Sidebar, SidebarShell } from "@/components/app/sidebar";
import { UserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { planFor } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { PLAN_CATALOG } from "@/lib/plans";
import { requireContext } from "@/lib/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1">
      <Suspense fallback={<SidebarShell />}>
        <Nav kind="sidebar" />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/80 px-4 backdrop-blur-md md:px-8">
          <Link href="/app" className="md:hidden" aria-label="Dashboard">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <Suspense fallback={<div className="h-9 w-44 animate-pulse rounded-xl bg-surface-2" />}>
              <HeaderUser />
            </Suspense>
          </div>
        </header>
        <Suspense fallback={<MobileNavShell />}>
          <Nav kind="mobile" />
        </Suspense>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

async function HeaderUser() {
  const { user, workspace } = await requireContext();
  return <UserMenu name={user.name} email={user.email} workspace={workspace.name} />;
}

async function Nav({ kind }: { kind: "sidebar" | "mobile" }) {
  const { workspace } = await requireContext();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.conversations)
    .where(and(eq(schema.conversations.workspaceId, workspace.id), eq(schema.conversations.status, "handoff")));
  const props = { handoffCount: Number(n), planName: PLAN_CATALOG[planFor(workspace)].name };
  return kind === "sidebar" ? <Sidebar {...props} /> : <MobileNav {...props} />;
}
