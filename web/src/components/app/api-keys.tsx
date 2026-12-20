"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createApiKey, revokeApiKey } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import { LocalTime } from "@/components/ui/time";
import { toast } from "@/components/ui/toast";

type Key = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };

export function ApiKeys({ chatbotId, keys }: { chatbotId: string; keys: Key[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<Key | null>(null);

  return (
    <div className="space-y-4">
      {fresh && (
        <div className="rounded-2xl bg-ok-soft p-4">
          <p className="text-[15px] font-[620] text-ok-text">Copy your new key now. It won&apos;t be shown again.</p>
          <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-surface py-1.5 pl-3.5 pr-1.5">
            <code className="min-w-0 flex-1 truncate font-mono text-sm text-fg" data-testid="new-api-key">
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
            const res = await createApiKey(chatbotId, name || "Default");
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
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="What it is for, like “production backend”" aria-label="Key name" />
        <Button type="submit" loading={pending} className="h-12">
          Create key
        </Button>
      </form>

      {keys.length > 0 && (
        <ul className="space-y-2">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-4 rounded-2xl bg-surface-2 py-3 pl-4 pr-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-[600] text-fg">{k.name}</div>
                <div className="text-[15px] leading-snug text-fg-3">
                  <span className="font-mono text-sm">{k.prefix}…</span>, created <LocalTime value={k.createdAt} mode="day" />,{" "}
                  {k.lastUsedAt ? (
                    <>
                      used <LocalTime value={k.lastUsedAt} mode="ago" />
                    </>
                  ) : (
                    "never used"
                  )}
                </div>
              </div>
              <Button size="sm" variant="danger-ghost" aria-label={`Revoke ${k.name}`} onClick={() => setRevoking(k)}>
                Revoke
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
            const res = await revokeApiKey(chatbotId, id);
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
