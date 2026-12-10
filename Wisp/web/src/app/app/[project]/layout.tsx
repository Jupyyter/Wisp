import { Suspense } from "react";
import { and, count, eq } from "drizzle-orm";
import { AppNav, AppNavShell } from "@/components/app/sidebar";
import { planOf } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { decodeSlug, listProjects, projectBySlug } from "@/lib/projects";
import { requireUser } from "@/lib/session";

type Params = Promise<{ project: string }>;

/**
 * A project's dashboard: the night frame holds the navigation, and each page
 * is a light "stage" set into it, like a picture in a frame. The frame is
 * exactly the size of the window: the stage scrolls inside it, so its rounded
 * edges and the menu never move. The project switcher sits at the top of the
 * rail, the person's own menu at its foot.
 */
export default function ProjectLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-frame md:flex-row md:gap-2.5 md:p-2.5">
      <Suspense fallback={<AppNavShell />}>
        <Nav params={params} />
      </Suspense>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-t-3xl bg-bg md:rounded-4xl">
        <main id="stage" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-7 sm:px-6 md:px-10 md:py-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

async function Nav({ params }: { params: Params }) {
  const { project: slug } = await params;
  const user = await requireUser();
  const [found, projects, plan] = await Promise.all([projectBySlug(user.id, decodeSlug(slug)), listProjects(user.id), planOf(user.id)]);

  let handoffCount = 0;
  if (found) {
    const [{ n }] = await db
      .select({ n: count() })
      .from(schema.conversations)
      .where(and(eq(schema.conversations.workspaceId, found.project.id), eq(schema.conversations.status, "handoff")));
    handoffCount = Number(n);
  }

  return (
    <AppNav
      project={
        found
          ? {
              id: found.project.id,
              slug: found.project.slug,
              name: found.project.name,
              role: found.project.role,
              accentColor: found.bot.accentColor,
            }
          : null
      }
      projects={projects}
      handoffCount={handoffCount}
      user={{ name: user.name, email: user.email, image: user.image ?? null, plan }}
    />
  );
}
