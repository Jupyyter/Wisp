"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FileText, Globe, RefreshCw, TextQuote, Trash2 } from "lucide-react";
import { deleteSources, reindexSources } from "@/lib/actions";
import { tintOf } from "@/lib/hue";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const ICONS: Record<string, typeof FileText> = { pdf: FileText, url: Globe, text: TextQuote };

/** The hue of each kind's tile. */
const HUES: Record<string, number> = { pdf: 22, url: 240, text: 310 };

/** What kind of source it is, as a coloured tile: a file, a web page or pasted text. */
export function SourceIcon({ type, className }: { type: string; className?: string }) {
  const Icon = ICONS[type] ?? FileText;
  return (
    <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl text-white", className)} style={{ background: tintOf(HUES[type] ?? 280) }}>
      <Icon className="size-[48%]" strokeWidth={2.1} />
    </span>
  );
}

/** Re-indexing and deleting sources, with their messages. Shared by the list (several at once) and the open document. */
export function useSourceActions(chatbotId: string) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function reindex(ids: string[]) {
    start(async () => {
      const res = await reindexSources(chatbotId, ids);
      if (res.ok) toast.success(`Re-indexing ${plural(res.data?.queued ?? ids.length)}`);
      else toast.error("Could not re-index", res.error);
      router.refresh();
    });
  }

  function remove(ids: string[], done: (deleted: boolean) => void) {
    start(async () => {
      const res = await deleteSources(chatbotId, ids);
      if (res.ok) toast.success(`Deleted ${plural(res.data?.deleted ?? ids.length)}`);
      else toast.error("Could not delete", res.error);
      done(res.ok);
      router.refresh();
    });
  }

  return { pending, reindex, remove };
}

const plural = (n: number) => `${n} source${n === 1 ? "" : "s"}`;

export function deletedText(n: number) {
  return n > 1
    ? "The assistant stops answering from them immediately. This can't be undone."
    : "The assistant stops answering from it immediately. This can't be undone.";
}

/** The buttons of an open document, for people who may change the knowledge base. */
export function SourceActions({ chatbotId, id, name, base, busy }: { chatbotId: string; id: string; name: string; base: string; busy: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const { pending, reindex, remove } = useSourceActions(chatbotId);
  return (
    <>
      <Button size="icon" variant="ghost" onClick={() => reindex([id])} disabled={pending || busy} title="Re-index" aria-label={`Re-index ${name}`}>
        <RefreshCw className="size-[18px]" strokeWidth={2} />
      </Button>
      <Button size="icon" variant="danger-ghost" onClick={() => setConfirming(true)} disabled={pending} title="Delete" aria-label={`Delete ${name}`}>
        <Trash2 className="size-[18px]" strokeWidth={2} />
      </Button>
      <ConfirmDialog
        open={confirming}
        onClose={() => !pending && setConfirming(false)}
        onConfirm={() =>
          remove([id], (deleted) => {
            setConfirming(false);
            if (deleted) router.push(base);
          })
        }
        busy={pending}
        title={`Delete ${name}?`}
        confirmLabel="Delete"
        description={deletedText(1)}
      />
    </>
  );
}
