"use client";

import { useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { acceptInviteAction } from "@/lib/project-actions";
import { authClient } from "@/lib/auth-client";
import { reloadTo } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/input";

/** "Join project": accepts the invite, then the action opens the project. */
export function JoinButton({ token, projectName }: { token: string; projectName: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <Button
        size="lg"
        className="w-full"
        loading={pending}
        onClick={() =>
          start(async () => {
            const res = await acceptInviteAction(token);
            if (res && !res.ok) setError(res.error);
          })
        }
      >
        Join {projectName} <ArrowRight className="size-4" />
      </Button>
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
    </div>
  );
}

/** Signs out and comes back to the same invite, to accept it with another account. */
export function SwitchAccount({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut().catch(() => {});
        reloadTo(`/invite/${token}`);
      }}
      className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text disabled:opacity-60"
    >
      {busy ? "Signing out…" : "Use another account"}
    </button>
  );
}
