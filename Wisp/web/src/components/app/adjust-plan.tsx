"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ExternalLink, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Notice } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { PLAN_CATALOG, PLAN_ORDER, priceLabel, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

type Mode = "stripe" | "demo" | "off";

type Props = {
  projectId: string;
  /** The project's billing page, where the dialog returns after a change. */
  billingPath: string;
  currentPlan: PlanId;
  mode: Mode;
  testMode: boolean;
  /** A downgrade to Free is already scheduled for the end of the period. */
  cancelScheduled: boolean;
  periodEnd: string | null;
  hasCustomer: boolean;
  canManage: boolean;
  /** Open the dialog immediately with this plan preselected (e.g. after choosing Pro on the pricing page). */
  initialSelection?: PlanId | null;
};

export function AdjustPlan({ projectId, billingPath, currentPlan, mode, testMode, cancelScheduled, periodEnd, hasCustomer, canManage, initialSelection }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(initialSelection) && canManage);
  const [selected, setSelected] = useState<PlanId>(initialSelection ?? currentPlan);
  const [busy, setBusy] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // What the plan will effectively be after the current period.
  const effectivePlan: PlanId = currentPlan === "pro" && cancelScheduled ? "free" : currentPlan;
  const noChange = selected === effectivePlan;

  function openDialog() {
    setSelected(effectivePlan === "free" ? "pro" : "free");
    setError(null);
    setOpen(true);
  }

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, plan: selected }),
      });
      const data = (await res.json().catch(() => ({}))) as
        | { ok: true; kind: "redirect"; url: string }
        | { ok: true; kind: "changed"; message: string }
        | { ok: false; error: string };
      if (!data.ok) {
        setError(("error" in data && data.error) || `Request failed (${res.status})`);
        return;
      }
      if (data.kind === "redirect") {
        window.location.assign(data.url); // Stripe Checkout
        return;
      }
      toast.success("Plan updated", data.message);
      setOpen(false);
      router.replace(billingPath);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function openPortal() {
    setPortalBusy(true);
    const res = await fetch("/api/billing/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      toast.error("Could not open the billing portal", data.error);
      setPortalBusy(false);
      return;
    }
    window.location.assign(data.url);
  }

  let confirmLabel = "Confirm";
  if (noChange) confirmLabel = "Current plan";
  else if (selected === "pro") {
    confirmLabel = currentPlan === "pro" ? "Keep Pro" : mode === "stripe" ? "Continue to checkout" : "Switch to Pro";
  } else {
    confirmLabel = mode === "stripe" ? "Downgrade at period end" : "Switch to Free";
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {/* These two sit on the night plan panel (see the billing page). */}
        <Button variant="inverse" onClick={openDialog} disabled={!canManage} title={!canManage ? "Only the project's owner can change the plan" : undefined}>
          <SlidersHorizontal className="size-4" /> Adjust plan
        </Button>
        {mode === "stripe" && hasCustomer && canManage && (
          <Button variant="frame-outline" onClick={openPortal} loading={portalBusy}>
            Invoices &amp; payment <ExternalLink className="size-3.5" />
          </Button>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        dismissable={!busy}
        size="lg"
        title="Adjust plan"
        description="Pick the plan for this project. You can change it again at any time."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button
              onClick={apply}
              loading={busy}
              disabled={noChange || (mode === "off" && selected === "pro" && currentPlan === "free")}
              variant={selected === "free" && !noChange ? "secondary" : "primary"}
            >
              {confirmLabel}
            </Button>
          </>
        }
      >
        <div role="radiogroup" aria-label="Plan" className="grid gap-3 sm:grid-cols-2">
          {PLAN_ORDER.map((id) => {
            const plan = PLAN_CATALOG[id];
            const isSelected = selected === id;
            const isCurrent = currentPlan === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-plan={id}
                onClick={() => setSelected(id)}
                className={cn(
                  "relative rounded-2xl border-[1.5px] p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                  isSelected ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <div className="flex min-h-6 items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold text-fg">{plan.name}</span>
                  <span className="flex items-center gap-1.5">
                    {isCurrent && <Badge tone={isSelected ? "brand" : "neutral"}>{cancelScheduled && id === "pro" ? "Until period end" : "Current"}</Badge>}
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border-[1.5px]",
                        isSelected ? "border-brand bg-brand text-brand-fg" : "border-line-strong",
                      )}
                      aria-hidden
                    >
                      {isSelected && <Check className="size-3" strokeWidth={3} />}
                    </span>
                  </span>
                </div>
                <div className="mt-3 text-[2rem] font-light leading-none tracking-[-0.03em] tabular-nums text-fg">{priceLabel(plan)}</div>
                <p className="mt-2 text-[13px] text-fg-3">{plan.tagline}</p>
                <ul className="mt-4 space-y-2 text-sm text-fg-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand-text" strokeWidth={2.25} /> {f}
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-3">
          {!noChange && selected === "free" && currentPlan === "pro" && mode === "stripe" && (
            <Notice tone="neutral" className="text-[13px]">
              Pro stays active until {periodEnd ?? "the end of the billing period"}; after that the project moves to Free and is no longer charged. Sources and
              members above the Free limits are kept, but you can&apos;t add new ones.
            </Notice>
          )}
          {!noChange && selected === "pro" && currentPlan === "free" && mode === "stripe" && (
            <Notice tone="neutral" className="text-[13px]">
              You&apos;ll be taken to Stripe&apos;s secure checkout.
              {testMode && (
                <>
                  {" "}
                  This server uses Stripe <strong>test mode</strong>: pay with card <code className="code-inline">4242 4242 4242 4242</code>, any future date and any CVC.
                  Nothing is charged.
                </>
              )}
            </Notice>
          )}
          {mode === "demo" && (
            <Notice tone="info" className="text-[13px]">
              <strong>Demo billing.</strong> Stripe isn&apos;t connected on this server, so the plan changes immediately and nothing is charged.
            </Notice>
          )}
          {mode === "off" && selected === "pro" && currentPlan === "free" && (
            <Notice tone="warn" className="text-[13px]">
              <strong>Payments aren&apos;t connected yet.</strong> Add a Stripe test key (<code className="code-inline">STRIPE_SECRET_KEY=sk_test_…</code>) to{" "}
              <code className="code-inline">.env</code> and restart, then upgrade through Stripe&apos;s checkout. Nothing is really charged in test mode.
            </Notice>
          )}
          {error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
        </div>
      </Modal>
    </>
  );
}
