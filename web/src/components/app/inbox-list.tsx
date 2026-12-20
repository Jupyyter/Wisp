"use client";

import { memo, useEffect, useRef } from "react";
import { CustomerAvatar } from "@/components/app/customer-avatar";
import { EmptyInbox } from "@/components/app/empty-inbox";
import { KeepFresh } from "@/components/app/keep-fresh";
import { Pane } from "@/components/app/panes";
import { useHere, WayLink } from "@/components/app/way";
import type { Look } from "@/components/chatbot-picture";
import { LocalTime } from "@/components/ui/time";
import { toast } from "@/components/ui/toast";
import type { InboxRow, InboxStatus } from "@/lib/inbox";
import { cn } from "@/lib/utils";

const FILTERS: { id: InboxStatus | null; label: string }[] = [
  { id: null, label: "All" },
  { id: "handoff", label: "Waiting" },
  { id: "open", label: "Assistant" },
  { id: "closed", label: "Closed" },
];

const NONE: Record<InboxStatus, string> = {
  handoff: "Nobody is waiting for a person.",
  open: "The assistant isn't in any conversation right now.",
  closed: "No closed conversations.",
};

/** Width of the list in a tool with two panes: the inbox and the knowledge base share it. */
export const LIST_PANE = "w-full lg:w-[20rem] lg:shrink-0 xl:w-[23.5rem] 2xl:w-[26rem]";

/**
 * The inbox's left pane: every conversation, newest first, with the people
 * who are waiting for an answer on top. It stays in place while conversations
 * open beside it, and refreshes itself so new messages show up on their own.
 * On phones it is the page at /inbox, and makes way for an open conversation.
 */
export function InboxList({
  base,
  chatbot,
  rows,
  counts,
  canManage,
  nothingToRead,
}: {
  base: string;
  chatbot: Look & { name: string };
  rows: InboxRow[];
  counts: Record<InboxStatus, number>;
  canManage: boolean;
  nothingToRead: boolean;
}) {
  const { pathname, params } = useHere();
  const status = FILTERS.find((f) => f.id && f.id === params.get("status"))?.id ?? null;
  const openId = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : null;

  // Somebody who just accepted an invite lands here: welcome them once.
  const joined = params.get("joined") === "1";
  useEffect(() => {
    if (!joined) return;
    window.history.replaceState(null, "", base);
    toast.success(`You manage ${chatbot.name} now`, "Its customers' questions arrive here.");
  }, [joined, base, chatbot.name]);

  // Keep the open conversation's row in sight (it may be far down when a link led here).
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [openId]);

  const shown = status ? rows.filter((r) => r.status === status) : rows;
  const waiting = shown.filter((r) => r.status === "handoff");
  const rest = shown.filter((r) => r.status !== "handoff");
  // With nothing chosen, wide screens open the first conversation of the list (see inbox/page.tsx).
  const first = openId ? null : (shown[0]?.id ?? null);
  const suffix = status ? `?status=${status}` : "";
  const total = counts.handoff + counts.open + counts.closed;
  const alone = total === 0 && !openId; // nothing to open beside it, so the list has the page to itself

  const row = (r: InboxRow) => <Row key={r.id} row={r} href={`${base}/${r.id}${suffix}`} current={r.id === openId} implied={r.id === first} />;

  return (
    <Pane className={cn(alone ? "flex-1" : LIST_PANE, openId && "hidden lg:flex")} aria-label="Conversations">
      <KeepFresh seconds={4} />
      <div className="border-b border-line px-4 pb-4 pt-5 md:px-5">
        <h1 className="title text-2xl text-fg">Inbox</h1>
        {total > 0 && (
          <nav className="mt-3.5 grid grid-cols-4 gap-1 rounded-2xl bg-surface-2 p-1" aria-label="Filter conversations">
            {FILTERS.map((f) => {
              const n = f.id ? counts[f.id] : total;
              const on = status === f.id;
              return (
                <WayLink
                  key={f.label}
                  href={f.id ? `${base}?status=${f.id}` : base}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex min-w-0 flex-col items-center gap-1 rounded-xl py-2 text-[13px] leading-none transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                    on ? "bg-brand font-[620] text-brand-fg shadow-soft" : "text-fg-2 hover:bg-surface-3 hover:text-fg",
                  )}
                >
                  <span className={cn("rounded-full text-[17px]/6 font-[680] tabular-nums", f.id === "handoff" && n > 0 && "min-w-6 bg-human px-1.5 text-center text-[15px]/6 text-human-fg")}>{n}</span>
                  {f.label}
                </WayLink>
              );
            })}
          </nav>
        )}
      </div>

      <div ref={list} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-2">
        {total === 0 ? (
          <EmptyInbox base={base} chatbot={chatbot} canManage={canManage} nothingToRead={nothingToRead} className="flex-1" />
        ) : shown.length === 0 ? (
          <p className="px-5 py-6 text-[15px] text-fg-3">{status ? NONE[status] : null}</p>
        ) : status ? (
          <ul className="space-y-0.5 px-2 pt-2">{shown.map(row)}</ul>
        ) : (
          <>
            {waiting.length > 0 && (
              <>
                <h2 className="px-5 pb-1.5 pt-4 text-sm font-[620] text-human-text">Waiting for a person</h2>
                <ul className="space-y-0.5 px-2">{waiting.map(row)}</ul>
                {rest.length > 0 && <h2 className="px-5 pb-1.5 pt-5 text-sm font-[620] text-fg-3">Everything else</h2>}
              </>
            )}
            <ul className={cn("space-y-0.5 px-2", waiting.length === 0 && "pt-2")}>{rest.map(row)}</ul>
          </>
        )}
      </div>
    </Pane>
  );
}

/** Who spoke last, when it helps to read the line: the customer's own words need no label. */
const SPEAKER: Record<string, string> = { assistant: "Assistant: ", agent: "Team: " };

/** Answers are lightly formatted; a one-line preview shows the words only. */
const plainText = (s: string) => s.replace(/\*\*|`/g, "").replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "").replace(/\s+/g, " ");

/** The look of a chosen row, in every list. `implied` is the one that wide screens open by themselves. */
export const rowClass = (current: boolean, implied: boolean) =>
  cn(
    "group/row rounded-2xl transition-colors",
    current ? "bg-brand text-brand-fg shadow-soft" : "hover:bg-surface-2",
    implied && "lg:bg-brand lg:text-brand-fg lg:shadow-soft lg:hover:bg-brand",
  );
/** Quieter words in such a row: on the solid colour they can't be grey. */
export const rowNote = (current: boolean, implied: boolean) => (current ? "text-brand-fg/90" : cn("text-fg-3", implied && "lg:text-brand-fg/90"));

/** memo: there can be a hundred of them, and a click changes two. */
const Row = memo(function Row({ row, href, current, implied }: { row: InboxRow; href: string; current: boolean; implied: boolean }) {
  const { status, last } = row;
  const note = rowNote(current, implied);
  return (
    <li>
      <WayLink
        href={href}
        aria-current={current ? "true" : undefined}
        className={cn("flex items-center gap-3.5 px-3 py-2.5 focus-visible:outline-offset-[-2px]", rowClass(current, implied))}
      >
        <CustomerAvatar seed={row.visitor} channel={row.channel} status={status} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-3">
            <span className={cn("min-w-0 flex-1 truncate text-base", status === "closed" ? "font-[480]" : "font-[600]")}>{row.title ?? "Untitled conversation"}</span>
            <LocalTime value={row.at} mode="short" className={cn("shrink-0 text-[13px] tabular-nums", note)} />
          </span>
          {last && (
            <span className={cn("mt-0.5 line-clamp-1 text-[15px]", note)}>
              {SPEAKER[last.role]}
              {plainText(last.text)}
            </span>
          )}
        </span>
      </WayLink>
    </li>
  );
});
