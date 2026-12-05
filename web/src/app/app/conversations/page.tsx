import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ChevronRight, Code2, Globe, Inbox, MessageSquareText } from "lucide-react";
import { ConversationStatus } from "@/components/app/conversation-status";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { db, schema } from "@/lib/db";
import { requireContext } from "@/lib/session";
import { cn, timeAgo } from "@/lib/utils";

const filters = [
  { id: "all", label: "All" },
  { id: "handoff", label: "Needs a human" },
  { id: "open", label: "Bot answering" },
  { id: "closed", label: "Closed" },
] as const;

const channelIcon = { widget: Globe, api: Code2, playground: MessageSquareText } as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ConversationsPage({ searchParams }: { searchParams: SearchParams }) {
  const { workspace } = await requireContext();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && filters.some((f) => f.id === sp.status) ? sp.status : "all";

  const rows = await db.query.conversations.findMany({
    where:
      status === "all"
        ? eq(schema.conversations.workspaceId, workspace.id)
        : and(eq(schema.conversations.workspaceId, workspace.id), eq(schema.conversations.status, status)),
    orderBy: [desc(schema.conversations.lastMessageAt)],
    limit: 100,
  });

  return (
    <>
      <PageHeader title="Inbox" description="Every conversation from the widget, the API and the playground." />
      <div className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1">
        {filters.map((f) => (
          <Link
            key={f.id}
            href={f.id === "all" ? "/app/conversations" : `/app/conversations?status=${f.id}`}
            className={cn(
              "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              status === f.id ? "bg-surface text-fg shadow-soft" : "text-fg-3 hover:text-fg",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-5" />}
          title={status === "all" ? "No conversations yet" : "Nothing here"}
          description={
            status === "all"
              ? "Ask something in the playground or embed the widget on a page to see conversations here."
              : "No conversations match this filter."
          }
        />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
          {rows.map((c) => {
            const Icon = channelIcon[c.channel as keyof typeof channelIcon] ?? MessageSquareText;
            return (
              <Link key={c.id} href={`/app/conversations/${c.id}`} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-3 group-hover:bg-surface-3">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-fg">{c.title ?? "Untitled conversation"}</div>
                  <div className="text-xs text-fg-3">
                    {c.channel} · {c.visitorId ? `visitor ${c.visitorId.slice(0, 6)}` : "dashboard"} · {timeAgo(c.lastMessageAt)}
                  </div>
                </div>
                <ConversationStatus status={c.status} />
                <ChevronRight className="size-4 shrink-0 text-fg-4" />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
