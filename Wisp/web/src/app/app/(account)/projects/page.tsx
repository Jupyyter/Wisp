import type { Metadata } from "next";
import Link from "next/link";
import { and, count, inArray, ne, sql } from "drizzle-orm";
import { ArrowRight, Plus } from "lucide-react";
import { OpenAccount } from "@/components/app/account-store";
import { ProjectTile } from "@/components/app/project-tile";
import { Avatar } from "@/components/app/user-menu";
import { buttonClass } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { planOf } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { projectHome } from "@/lib/links";
import { ROLE_INFO } from "@/lib/permissions";
import { PLAN_CATALOG } from "@/lib/plans";
import { listProjects } from "@/lib/projects";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Projects" };

/** Every project you belong to, as cards, with what needs attention in each. */
export default async function ProjectsPage() {
  const user = await requireUser();
  const [projects, planId] = await Promise.all([listProjects(user.id), planOf(user.id)]);
  const plan = PLAN_CATALOG[planId];
  const ids = projects.map((p) => p.id);

  const [sources, conversations, people] = ids.length
    ? await Promise.all([
        db
          .select({ id: schema.sources.workspaceId, n: count() })
          .from(schema.sources)
          .where(inArray(schema.sources.workspaceId, ids))
          .groupBy(schema.sources.workspaceId),
        db
          .select({ id: schema.conversations.workspaceId, n: count() })
          .from(schema.conversations)
          .where(
            and(
              inArray(schema.conversations.workspaceId, ids),
              sql`${schema.conversations.createdAt} >= now() - interval '30 days'`,
              ne(schema.conversations.channel, "playground"),
            ),
          )
          .groupBy(schema.conversations.workspaceId),
        db
          .select({
            id: schema.memberships.workspaceId,
            name: schema.user.name,
            image: schema.user.image,
            role: schema.memberships.role,
            rank: sql<number>`row_number() over (partition by ${schema.memberships.workspaceId} order by ${schema.memberships.createdAt})`,
            total: sql<number>`count(*) over (partition by ${schema.memberships.workspaceId})`,
          })
          .from(schema.memberships)
          .innerJoin(schema.user, sql`${schema.user.id} = ${schema.memberships.userId}`)
          .where(inArray(schema.memberships.workspaceId, ids)),
      ])
    : [[], [], []];

  const sourcesBy = new Map(sources.map((r) => [r.id, Number(r.n)]));
  const conversationsBy = new Map(conversations.map((r) => [r.id, Number(r.n)]));
  const peopleBy = new Map<string, { faces: { name: string; image: string | null }[]; total: number; owner: string | null }>();
  for (const p of people) {
    const entry = peopleBy.get(p.id) ?? { faces: [], total: Number(p.total), owner: null };
    if (Number(p.rank) <= 4) entry.faces.push({ name: p.name, image: p.image });
    if (p.role === "owner") entry.owner = p.name;
    peopleBy.set(p.id, entry);
  }
  const owned = projects.filter((p) => p.role === "owner").length;
  const atLimit = owned >= plan.limits.projects;

  return (
    <>
      <PageHeader
        title="Your projects"
        description="Each project has its own assistant, knowledge base, inbox and team."
        action={
          !atLimit ? (
            <Link href="/app/new" className={buttonClass()}>
              <Plus className="size-4" /> New project
            </Link>
          ) : undefined
        }
      />

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const team = peopleBy.get(p.id) ?? { faces: [], total: 0, owner: null };
          const n = sourcesBy.get(p.id) ?? 0;
          const c = conversationsBy.get(p.id) ?? 0;
          return (
            <li key={p.id}>
              <Link
                href={projectHome(p.slug)}
                className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-pop focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
              >
                <div className="flex items-start gap-3.5">
                  <ProjectTile name={p.name} color={p.accentColor} className="size-11 rounded-[0.85rem] text-lg" />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="truncate text-[16px] font-[600] text-fg">{p.name}</div>
                    <div className="mt-0.5 truncate text-[13px] text-fg-3">
                      {p.role === "owner" ? "Owner · on your plan" : `${ROLE_INFO[p.role].label} · ${team.owner ?? "someone"}'s project`}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-end justify-between gap-4">
                  <dl className="flex gap-6">
                    <div>
                      <dt className="text-xs text-fg-3">Sources</dt>
                      <dd className="mt-0.5 text-xl font-light tabular-nums tracking-[-0.02em] text-fg">{n}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-3">Chats, 30 days</dt>
                      <dd className="mt-0.5 text-xl font-light tabular-nums tracking-[-0.02em] text-fg">{c}</dd>
                    </div>
                  </dl>
                  {p.waiting > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-human-soft px-2.5 py-1 text-xs font-[600] text-human-text">
                      <span className="size-1.5 rounded-full bg-human" aria-hidden /> {p.waiting} waiting
                    </span>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                  <span className="flex items-center">
                    <span className="flex -space-x-2">
                      {team.faces.map((f, i) => (
                        <Avatar key={i} name={f.name} image={f.image} className="size-7 border-2 border-surface bg-surface-3 text-[11px] text-fg-2" />
                      ))}
                    </span>
                    <span className="ml-2.5 text-[13px] text-fg-3">{team.total === 1 ? "Just you" : `${team.total} people`}</span>
                  </span>
                  <ArrowRight className="size-4 text-fg-4 transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
                </div>
              </Link>
            </li>
          );
        })}

        <li>
          {atLimit ? (
            <div className="flex h-full min-h-[13.5rem] flex-col items-center justify-center rounded-3xl border-[1.5px] border-dashed border-line-strong p-5 text-center">
              <span className="text-[15px] font-[600] text-fg">You own {owned} of {plan.limits.projects} projects</span>
              <span className="mt-1 max-w-[16rem] text-[13px] leading-relaxed text-fg-3">That is the most the {plan.name} plan allows.</span>
              {planId === "free" && (
                <OpenAccount tab="billing" className="mt-4 text-sm font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
                  See the Pro plan
                </OpenAccount>
              )}
            </div>
          ) : (
            <Link
              href="/app/new"
              className="flex h-full min-h-[13.5rem] flex-col items-center justify-center rounded-3xl border-[1.5px] border-dashed border-line-strong p-5 text-center transition-colors hover:border-brand hover:bg-brand-soft/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
            >
              <span className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-brand-line text-brand-text">
                <Plus className="size-5" />
              </span>
              <span className="mt-3 text-[15px] font-[600] text-fg">New project</span>
              <span className="mt-1 max-w-[16rem] text-[13px] leading-relaxed text-fg-3">
                A separate assistant, for another product, site or client. {owned} of {plan.limits.projects} used.
              </span>
            </Link>
          )}
        </li>
      </ul>
    </>
  );
}
