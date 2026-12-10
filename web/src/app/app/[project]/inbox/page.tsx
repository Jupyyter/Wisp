import Link from "next/link";
import { and, count, desc, eq } from "drizzle-orm";
import { ChevronRight, Code2, Globe, Inbox, MessageSquareText } from "lucide-react";
import { ConversationStatus } from "@/components/app/conversation-status";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { LocalTime } from "@/components/ui/time";
import { db, schema } from "@/lib/db";
import { requireProject } from "@/lib/projects";
import { cn } from "@/lib/utils";

const filters = [
  { id: "all", label: "All" },
  { id: "handoff", label: "Needs a human" },
  { id: "open", label: "Bot answering" },
  { id: "closed", label: "Closed" },
] as const;

const channels = {
  widget: { icon: Globe, label: "Widget" },
  api: { icon: Code2, label: "API" },
  playground: { icon: MessageSquareText, label: "Playground" },
} as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InboxPage({ params, searchParams }: { params: Promise<{ project: string }>; searchParams: SearchParams }) {
  const { project: workspace } = await requireProject((await params).project);
  const base = `/app/${workspace.slug}/inbox`;
  const sp = await searchParams;
  const status = typeof sp.status === "string" && filters.some((f) => f.id === sp.status) ? sp.status : "all";

  const [rows, byStatus] = await Promise.all([
    db.query.conversations.findMany({
      where:
        status === "all"
          ? eq(schema.conversations.workspaceId, workspace.id)
          : and(eq(schema.conversations.workspaceId, workspace.id), eq(schema.conversations.status, status)),
      orderBy: [desc(schema.conversations.lastMessageAt)],
      limit: 100,
    }),
    // How many conversations sit behind each filter.
    db
      .select({ status: schema.conversations.status, n: count() })
      .from(schema.conversations)
      .where(eq(schema.conversations.workspaceId, workspace.id))
      .groupBy(schema.conversations.status),
  ]);
  const counts: Record<string, number> = { all: 0 };
  for (const r of byStatus) {
    counts[r.status] = Number(r.n);
    counts.all += Number(r.n);
  }

  return (
    <>
      <PageHeader title="Inbox" description="Every conversation from the widget, the API and the playground." />
      <nav className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-surface-2 p-1" aria-label="Filter conversations">
        {filters.map((f) => {
          const n = counts[f.id] ?? 0;
          const current = status === f.id;
          return (
            <Link
              key={f.id}
              href={f.id === "all" ? base : `${base}?status=${f.id}`}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                current ? "bg-surface font-[550] text-fg shadow-soft" : "text-fg-3 hover:text-fg",
              )}
            >
              {f.label}
              <span
                className={cn(
                  "min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-5 tabular-nums",
                  f.id === "handoff" && n > 0 ? "bg-human text-human-fg" : current ? "bg-surface-2 text-fg-2" : "bg-surface-3/70 text-fg-3",
                )}
              >
                {n}
              </span>
            </Link>
          );
        })}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-5" strokeWidth={1.75} />}
          title={status === "all" ? "No conversations yet" : "Nothing here"}
          description={
            status === "all"
              ? "Ask something in the playground or embed the widget on a page to see conversations here."
              : "No conversations match this filter."
          }
        />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {rows.map((c) => {
            const channel = channels[c.channel as keyof typeof channels] ?? { icon: MessageSquareText, label: c.channel };
            return (
              <Link key={c.id} href={`${base}/${c.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2/70">
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full border",
                    c.status === "handoff" ? "border-human-line text-human-text" : "border-line-strong text-fg-3",
                  )}
                >
                  <channel.icon className="size-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className={cn("line-clamp-2 text-[15px] text-fg sm:line-clamp-1", c.status === "closed" ? "font-normal text-fg-2" : "font-[550]")}>
                    {c.title ?? "Untitled conversation"}
                  </div>
                  <div className="truncate text-[13px] text-fg-3">
                    {channel.label}, {c.visitorId ? `visitor ${c.visitorId.slice(0, 6)}` : "dashboard"}
                    <span className="sm:hidden">
                      , <LocalTime value={c.lastMessageAt.toISOString()} mode="ago" />
                    </span>
                  </div>
                  {/* On phones the status sits under the title, so the title keeps the full width. */}
                  <div className="mt-1.5 sm:hidden">
                    <ConversationStatus status={c.status} />
                  </div>
                </div>
                <LocalTime value={c.lastMessageAt.toISOString()} mode="ago" className="hidden shrink-0 text-[13px] text-fg-3 sm:block" />
                <span className="hidden sm:inline-flex">
                  <ConversationStatus status={c.status} />
                </span>
                <ChevronRight className="size-4 shrink-0 text-fg-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
