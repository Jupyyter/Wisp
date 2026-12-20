"use client";

import { useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { acceptInviteAction } from "@/lib/chatbot-actions";
import { reloadTo } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/input";

/** "Accept the invite"; the action then opens the chatbot. */
export function AcceptButton({ token }: { token: string }) {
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
        Accept the invite <ArrowRight className="size-4" />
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
      className="font-[600] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text disabled:opacity-60"
    >
      {busy ? "Signing out…" : "Use another account"}
    </button>
  );
}
