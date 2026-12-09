import { Suspense } from "react";
import { and, count, eq } from "drizzle-orm";
import { AppNav, AppNavShell } from "@/components/app/sidebar";
import { planFor } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { PLAN_CATALOG } from "@/lib/plans";
import { requireContext } from "@/lib/session";

/**
 * Dashboard shell: the night frame holds the navigation, and each page is a
 * light "stage" set into it. There is no top bar; account and theme sit at
 * the foot of the rail.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-frame md:flex-row md:gap-2.5 md:p-2.5">
      <Suspense fallback={<AppNavShell />}>
        <Nav />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col rounded-t-3xl bg-bg md:rounded-4xl">
        <main className="flex-1 px-4 py-7 sm:px-6 md:px-10 md:py-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

async function Nav() {
  const { user, workspace } = await requireContext();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.conversations)
    .where(and(eq(schema.conversations.workspaceId, workspace.id), eq(schema.conversations.status, "handoff")));
  return (
    <AppNav
      handoffCount={Number(n)}
      planName={PLAN_CATALOG[planFor(workspace)].name}
      user={{ name: user.name, email: user.email, image: user.image ?? null, workspace: workspace.name }}
    />
  );
}
