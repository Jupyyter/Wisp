"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import { createApiKey, revokeApiKey } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

type Key = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };

export function ApiKeys({ keys }: { keys: Key[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<Key | null>(null);

  return (
    <div className="space-y-4">
      {fresh && (
        <div className="rounded-xl border border-ok-line bg-ok-soft p-3.5">
          <p className="text-xs font-medium text-ok-text">Copy your new key now — it won&apos;t be shown again.</p>
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-surface py-1 pl-3 pr-1">
            <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg" data-testid="new-api-key">
              {fresh}
            </code>
            <CopyButton value={fresh} />
          </div>
        </div>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await createApiKey(name || "Default");
            if (res.ok && res.data) {
              setFresh(res.data.key);
              toast.success("API key created");
            } else if (!res.ok) {
              toast.error("Could not create the key", res.error);
            }
            setName("");
            router.refresh();
          });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name (e.g. production backend)" aria-label="Key name" />
        <Button type="submit" loading={pending} variant="secondary">
          <KeyRound className="size-4" /> Create key
        </Button>
      </form>

      {keys.length === 0 ? (
        <p className="text-sm text-fg-3">No API keys yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
              <KeyRound className="size-4 shrink-0 text-fg-4" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-fg">{k.name}</div>
                <div className="truncate text-xs text-fg-3">
                  <span className="font-mono">{k.prefix}…</span> · created {formatDate(k.createdAt)} · {k.lastUsedAt ? `last used ${formatDate(k.lastUsedAt)}` : "never used"}
                </div>
              </div>
              <Button size="icon" variant="danger-ghost" title="Revoke" aria-label={`Revoke ${k.name}`} onClick={() => setRevoking(k)}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={revoking !== null}
        onClose={() => !pending && setRevoking(null)}
        busy={pending}
        title="Revoke API key?"
        confirmLabel="Revoke"
        description={<>Requests using “{revoking?.name}” will start failing immediately. This can&apos;t be undone.</>}
        onConfirm={() => {
          if (!revoking) return;
          const id = revoking.id;
          start(async () => {
            await revokeApiKey(id);
            setRevoking(null);
            toast.success("API key revoked");
            router.refresh();
          });
        }}
      />
    </div>
  );
}
