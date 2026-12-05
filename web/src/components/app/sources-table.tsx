"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { FileText, Globe, RefreshCw, TextQuote, Trash2, X } from "lucide-react";
import { deleteSources, reindexSources } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { cn, timeAgo } from "@/lib/utils";

export type SourceRow = {
  id: string;
  type: string;
  name: string;
  url: string | null;
  status: string;
  error: string | null;
  chunkCount: number;
  charCount: number;
  createdAt: string;
  stale: boolean;
};

const icons: Record<string, React.ComponentType<{ className?: string }>> = {
  pdf: FileText,
  url: Globe,
  text: TextQuote,
};

export function SourcesTable({ sources }: { sources: SourceRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ ids: string[]; label: string } | null>(null);

  // Keep the selection in sync when rows disappear (deleted elsewhere).
  const ids = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const selected = useMemo(() => new Set([...picked].filter((id) => ids.has(id))), [picked, ids]);

  // Live status: refresh while anything is still being indexed.
  const indexing = sources.some((s) => s.status === "queued" || s.status === "processing");
  useEffect(() => {
    if (!indexing) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [indexing, router]);

  if (sources.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="size-5" />}
        title="No sources yet"
        description="Add PDFs, web pages or some text and the assistant will start answering from them."
      />
    );
  }

  const allSelected = selected.size === sources.length;
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function reindex(list: string[]) {
    start(async () => {
      const res = await reindexSources(list);
      if (res.ok) toast.success(`Re-indexing ${res.data?.queued ?? list.length} source${list.length > 1 ? "s" : ""}`);
      else toast.error("Could not re-index", res.error);
      router.refresh();
    });
  }

  function confirmDelete() {
    if (!confirm) return;
    const list = confirm.ids;
    start(async () => {
      const res = await deleteSources(list);
      setConfirm(null);
      if (res.ok) {
        toast.success(`Deleted ${res.data?.deleted ?? list.length} source${list.length > 1 ? "s" : ""}`);
        setPicked(new Set());
      } else {
        toast.error("Could not delete", res.error);
      }
      router.refresh();
    });
  }

  const staleCount = sources.filter((s) => s.stale).length;

  return (
    <>
      {staleCount > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-text">
          <span>
            {staleCount} source{staleCount > 1 ? "s were" : " was"} indexed with a different embedding model and {staleCount > 1 ? "are" : "is"} ignored by search until
            re-indexed.
          </span>
          <Button size="sm" variant="outline" onClick={() => reindex(sources.filter((s) => s.stale).map((s) => s.id))} loading={pending}>
            <RefreshCw className="size-3.5" /> Re-index them
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
        {/* Bulk action bar — replaces the header row while something is selected */}
        <div className={cn("flex h-12 items-center gap-3 border-b border-line px-4", selected.size > 0 ? "bg-brand-soft" : "bg-surface-2")}>
          <input
            type="checkbox"
            aria-label={allSelected ? "Deselect all" : "Select all"}
            className="size-4 cursor-pointer accent-brand"
            checked={allSelected}
            ref={(el) => {
              if (el) el.indeterminate = selected.size > 0 && !allSelected;
            }}
            onChange={() => setPicked(allSelected ? new Set() : new Set(sources.map((s) => s.id)))}
          />
          {selected.size > 0 ? (
            <>
              <span className="text-sm font-medium text-brand-text">{selected.size} selected</span>
              <div className="ml-auto flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => reindex([...selected])} disabled={pending}>
                  <RefreshCw className="size-3.5" /> Re-index
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={pending}
                  onClick={() => setConfirm({ ids: [...selected], label: `${selected.size} source${selected.size > 1 ? "s" : ""}` })}
                >
                  <Trash2 className="size-3.5" /> Delete
                </Button>
                <Button size="icon" variant="ghost" onClick={() => setPicked(new Set())} aria-label="Clear selection">
                  <X className="size-4" />
                </Button>
              </div>
            </>
          ) : (
            <span className="text-xs font-medium uppercase tracking-wide text-fg-3">
              {sources.length} source{sources.length > 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sr-only">
              <tr>
                <th>Select</th>
                <th>Source</th>
                <th>Status</th>
                <th>Chunks</th>
                <th>Characters</th>
                <th>Added</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sources.map((s) => {
                const Icon = icons[s.type] ?? FileText;
                const isSelected = selected.has(s.id);
                return (
                  <tr key={s.id} className={cn("transition-colors", isSelected ? "bg-brand-soft/40" : "hover:bg-surface-2/60")}>
                    <td className="w-10 py-3 pl-4">
                      <input
                        type="checkbox"
                        aria-label={`Select ${s.name}`}
                        className="size-4 cursor-pointer accent-brand"
                        checked={isSelected}
                        onChange={() => toggle(s.id)}
                      />
                    </td>
                    <td className="max-w-0 py-3 pl-2 pr-3" style={{ width: "46%" }}>
                      <div className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-fg-3">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-fg" title={s.name}>
                            {s.name}
                          </div>
                          {s.url && <div className="truncate text-xs text-fg-3">{s.url}</div>}
                          {s.status === "failed" && s.error && <div className="mt-0.5 text-xs text-danger-text">{s.error}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={s.status} stale={s.stale} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-fg-2" title="Chunks in the vector store">
                      {s.chunkCount} <span className="text-fg-4">chunks</span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-fg-3">{s.charCount.toLocaleString("en-US")} chars</td>
                    <td className="whitespace-nowrap px-3 py-3 text-fg-3">{timeAgo(s.createdAt)}</td>
                    <td className="py-3 pl-1 pr-3">
                      <div className="flex justify-end gap-0.5">
                        <Button size="icon" variant="ghost" title="Re-index" aria-label={`Re-index ${s.name}`} disabled={pending} onClick={() => reindex([s.id])}>
                          <RefreshCw className="size-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="danger-ghost"
                          title="Delete"
                          aria-label={`Delete ${s.name}`}
                          disabled={pending}
                          onClick={() => setConfirm({ ids: [s.id], label: `“${s.name}”` })}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => !pending && setConfirm(null)}
        onConfirm={confirmDelete}
        busy={pending}
        title={confirm && confirm.ids.length > 1 ? "Delete sources?" : "Delete source?"}
        confirmLabel="Delete"
        description={
          <>
            {confirm?.label} and {confirm && confirm.ids.length > 1 ? "their" : "its"} indexed chunks will be removed. The assistant stops answering from{" "}
            {confirm && confirm.ids.length > 1 ? "them" : "it"} immediately. This can&apos;t be undone.
          </>
        }
      />
    </>
  );
}

export function StatusBadge({ status, stale }: { status: string; stale?: boolean }) {
  if (stale) return <Badge tone="warn">Re-index needed</Badge>;
  switch (status) {
    case "ready":
      return <Badge tone="ok">Ready</Badge>;
    case "processing":
      return (
        <Badge tone="info">
          <span className="size-1.5 animate-pulse rounded-full bg-info" /> Indexing
        </Badge>
      );
    case "queued":
      return <Badge tone="warn">Queued</Badge>;
    case "failed":
      return <Badge tone="danger">Failed</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
}
