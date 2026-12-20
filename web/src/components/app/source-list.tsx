"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { RefreshCw, Trash2, X } from "lucide-react";
import { AddSourceDialog } from "@/components/app/add-source-dialog";
import { LIST_PANE, rowClass, rowNote } from "@/components/app/inbox-list";
import { Pane } from "@/components/app/panes";
import { deletedText, SourceIcon, useSourceActions } from "@/components/app/source-actions";
import { useHere, WayLink } from "@/components/app/way";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/card";
import { Notice } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import type { SourceRow } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

/**
 * The knowledge base's left pane: every source with how often answers cite it,
 * so it shows which documents do the work and which nobody needed. People who
 * may change it (owners, admins) tick rows to re-index or delete several at
 * once, by the icon in front of each; agents see the same list read-only. On
 * phones it is the page at /knowledge, and makes way for an open document.
 */
export function SourceList({
  chatbotId,
  look,
  base,
  canManage,
  sources,
}: {
  chatbotId: string;
  look: Look;
  base: string;
  canManage: boolean;
  sources: SourceRow[];
}) {
  const router = useRouter();
  const { pathname } = useHere();
  const openId = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : null;
  const alone = sources.length === 0 && !openId; // nothing to open beside it, so the list has the page to itself
  const implied = openId ? null : (sources[0]?.id ?? null); // wide screens open the first source (see knowledge/page.tsx)

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const { pending, reindex, remove } = useSourceActions(chatbotId);
  const [, start] = useTransition();

  // Keep the selection in step when rows disappear (deleted elsewhere).
  const ids = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const selected = useMemo(() => new Set([...picked].filter((id) => ids.has(id))), [picked, ids]);
  const all = sources.length > 0 && selected.size === sources.length;

  // Live status: refresh while anything is still being indexed.
  const indexing = sources.some((s) => s.status === "queued" || s.status === "processing");
  useEffect(() => {
    if (!indexing) return;
    const t = setInterval(() => start(() => router.refresh()), 2000);
    return () => clearInterval(t);
  }, [indexing, router]);

  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[data-open="true"]')?.scrollIntoView({ block: "nearest" });
  }, [openId]);

  const stale = sources.filter((s) => s.stale);
  const most = Math.max(1, ...sources.map((s) => s.cited));
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Pane className={cn(alone ? "flex-1" : LIST_PANE, openId && "hidden lg:flex")} aria-label="Sources">
      {selected.size > 0 ? (
        <div className="flex min-h-[4.5rem] items-center gap-1 border-b border-line bg-brand-soft pl-[1.625rem] pr-3">
          <input
            type="checkbox"
            aria-label={all ? "Deselect all" : "Select all"}
            className="size-[1.125rem] cursor-pointer"
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = !all;
            }}
            onChange={() => setPicked(all ? new Set() : new Set(ids))}
          />
          <span className="flex-1 pl-3 text-base font-[640] text-brand-text">{selected.size} selected</span>
          <Button size="icon" variant="ghost" onClick={() => reindex([...selected])} disabled={pending} title="Re-index" aria-label="Re-index the selected sources">
            <RefreshCw className="size-[18px]" strokeWidth={2} />
          </Button>
          <Button size="icon" variant="danger-ghost" onClick={() => setConfirming(true)} disabled={pending} title="Delete" aria-label="Delete the selected sources">
            <Trash2 className="size-[18px]" strokeWidth={2} />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => setPicked(new Set())} title="Clear the selection" aria-label="Clear the selection">
            <X className="size-[18px]" strokeWidth={2} />
          </Button>
        </div>
      ) : (
        <div className="flex min-h-[4.5rem] items-center justify-between gap-3 border-b border-line pl-4 pr-3.5 md:pl-5">
          <h1 className="title whitespace-nowrap text-xl text-fg 2xl:text-2xl">Knowledge base</h1>
          {canManage && <AddSourceDialog chatbotId={chatbotId} />}
        </div>
      )}

      <div ref={list} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {stale.length > 0 && canManage && (
          <Notice tone="warn" className="m-3">
            {stale.length === 1 ? "1 source was" : `${stale.length} sources were`} indexed with a different embedding model. Search ignores {stale.length === 1 ? "it" : "them"} until re-indexed.
            <span className="mt-2.5 block">
              <Button size="sm" variant="outline" onClick={() => reindex(stale.map((s) => s.id))} loading={pending}>
                Re-index {stale.length === 1 ? "it" : "them"}
              </Button>
            </span>
          </Notice>
        )}
        {sources.length === 0 ? (
          <EmptyState
            className="flex-1"
            picture={<ChatbotPicture {...look} className="size-28 shadow-soft" />}
            title="Give the assistant something to read"
            description={
              canManage
                ? "Add PDFs, web pages, Google Docs or pasted text. It answers only from what is in here, and every answer points back at the passage it used."
                : "Nobody has added any sources yet. The owner and admins can add them."
            }
          />
        ) : (
          <ul className="space-y-0.5 p-2">
            {sources.map((s) => {
              const open = s.id === openId;
              const first = s.id === implied;
              const ticked = selected.has(s.id);
              return (
                <li key={s.id} data-open={open} className={cn("relative flex items-center", rowClass(open, first))}>
                  {/* The kind of source, which turns into its tick box on hover, with the keyboard, and once anything is ticked.
                      Touch screens have no hover: there, tapping the icon ticks the row, as in mail apps. */}
                  <span className="relative ml-3 flex size-11 shrink-0 items-center justify-center">
                    <SourceIcon
                      type={s.type}
                      className={cn(canManage && (selected.size > 0 ? "invisible" : "group-focus-within/row:invisible group-hover/row:invisible [@media(hover:none)]:visible"))}
                    />
                    {canManage && (
                      <label className="absolute inset-0 flex cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          aria-label={`Select ${s.name}`}
                          checked={ticked}
                          onChange={() => toggle(s.id)}
                          className={cn(
                            "size-[1.125rem] cursor-pointer",
                            selected.size === 0 && "opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 [@media(hover:none)]:opacity-0",
                          )}
                        />
                      </label>
                    )}
                  </span>
                  <WayLink
                    href={`${base}/${s.id}`}
                    aria-current={open ? "true" : undefined}
                    className="min-w-0 flex-1 rounded-2xl py-2.5 pl-3.5 pr-4 focus-visible:outline-offset-[-2px]"
                  >
                    <span className="block truncate text-base font-[600]" title={s.name}>
                      {s.name}
                    </span>
                    <span className="mt-0.5 block text-[15px]">
                      <SourceState source={s} current={open} implied={first} most={most} />
                    </span>
                  </WayLink>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => !pending && setConfirming(false)}
        onConfirm={() =>
          remove([...selected], (deleted) => {
            setConfirming(false);
            if (!deleted) return;
            setPicked(new Set());
            if (openId && selected.has(openId)) router.push(base);
          })
        }
        busy={pending}
        title={selected.size > 1 ? `Delete ${selected.size} sources?` : "Delete source?"}
        confirmLabel="Delete"
        description={deletedText(selected.size)}
      />
    </Pane>
  );
}

/**
 * The line under a source's name: its state while something needs saying about
 * it, otherwise how much answers lean on it, compared with the one they lean on
 * most.
 */
function SourceState({ source: s, current, implied, most }: { source: SourceRow; current: boolean; implied: boolean; most: number }) {
  const solid = current ? "text-current" : implied ? "lg:text-current" : "";
  if (s.stale)
    return (
      <Badge tone="warn" dot plain className={cn("text-[15px]", solid)}>
        Re-index needed
      </Badge>
    );
  if (s.status === "failed") return <span className={cn("line-clamp-2 text-danger-text", solid)}>{s.error ?? "Indexing failed."}</span>;
  if (s.status !== "ready")
    return (
      <Badge tone="info" dot pulse plain className={cn("text-[15px]", solid)}>
        {s.status === "queued" ? "Waiting to be indexed" : "Indexing"}
      </Badge>
    );
  if (s.cited === 0) return <span className={rowNote(current, implied)}>Not cited in the last 30 days</span>;
  return (
    <span className="flex items-center gap-2.5">
      <span className={cn("shrink-0 tabular-nums", rowNote(current, implied))}>Cited {s.cited === 1 ? "once" : `${s.cited.toLocaleString("en-US")} times`}</span>
      <span aria-hidden className={cn("h-1.5 min-w-0 flex-1 overflow-hidden rounded-full", current ? "bg-brand-fg/25" : cn("bg-surface-3", implied && "lg:bg-brand-fg/25"))}>
        <span className={cn("block h-full rounded-full", current ? "bg-brand-fg" : cn("bg-brand", implied && "lg:bg-brand-fg"))} style={{ width: `${Math.max(4, (s.cited / most) * 100)}%` }} />
      </span>
    </span>
  );
}
