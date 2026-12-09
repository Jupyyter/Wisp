"use client";

import { useState } from "react";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BillingActions({ plan, configured, hasCustomer }: { plan: "free" | "pro"; configured: boolean; hasCustomer: boolean }) {
  const [busy, setBusy] = useState<"checkout" | "portal" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(kind: "checkout" | "portal") {
    setBusy(kind);
    setError(null);
    const res = await fetch(`/api/billing/${kind}`, { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      setError(data.error ?? `Request failed (${res.status})`);
      setBusy(null);
      return;
    }
    window.location.assign(data.url);
  }

  if (!configured) {
    return (
      <p className="max-w-xs text-[13px] text-fg-3">
        Set <code>STRIPE_SECRET_KEY</code>, <code>STRIPE_PRICE_PRO</code> and <code>STRIPE_WEBHOOK_SECRET</code> to enable upgrades.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        {plan === "free" ? (
          <Button onClick={() => go("checkout")} loading={busy === "checkout"}>
            Upgrade to Pro <ArrowUpRight className="size-4" />
          </Button>
        ) : null}
        {hasCustomer && (
          <Button variant="outline" onClick={() => go("portal")} loading={busy === "portal"}>
            Manage billing <ExternalLink className="size-4" />
          </Button>
        )}
      </div>
      {error && <p className="text-[13px] text-danger-text">{error}</p>}
    </div>
  );
}
