"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import { createApiKey, revokeApiKey } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import { LocalTime } from "@/components/ui/time";
import { toast } from "@/components/ui/toast";

type Key = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };

export function ApiKeys({ projectId, keys }: { projectId: string; keys: Key[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<Key | null>(null);

  return (
    <div className="space-y-4">
      {fresh && (
        <div className="rounded-2xl bg-ok-soft p-4">
          <p className="text-[13px] font-[550] text-ok-text">Copy your new key now — it won&apos;t be shown again.</p>
          <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-surface py-1.5 pl-3.5 pr-1.5">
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
            const res = await createApiKey(projectId, name || "Default");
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
        <ul className="divide-y divide-line border-y border-line">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3.5 py-3 text-sm">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-fg-3">
                <KeyRound className="size-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-[550] text-fg">{k.name}</div>
                <div className="truncate text-[13px] text-fg-3">
                  <span className="font-mono text-xs">{k.prefix}…</span>, created <LocalTime value={k.createdAt} />,{" "}
                  {k.lastUsedAt ? (
                    <>
                      last used <LocalTime value={k.lastUsedAt} />
                    </>
                  ) : (
                    "never used"
                  )}
                </div>
              </div>
              <Button size="icon" variant="danger-ghost" title="Revoke" aria-label={`Revoke ${k.name}`} onClick={() => setRevoking(k)}>
                <Trash2 className="size-4" strokeWidth={1.75} />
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
            const res = await revokeApiKey(projectId, id);
            setRevoking(null);
            if (res.ok) toast.success("API key revoked");
            else toast.error("Could not revoke the key", res.error);
            router.refresh();
          });
        }}
      />
    </div>
  );
}
