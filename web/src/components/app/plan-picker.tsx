"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlanCards } from "@/components/plan-cards";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { PLAN_CATALOG, type PlanId } from "@/lib/plans";

type Props = {
  current: PlanId;
  mode: "stripe" | "demo" | "off";
  testMode: boolean;
  status: string | null;
  periodEnd: string | null;
  cancelScheduled: boolean;
  /** The saved card, if any: Pro is paid with it without leaving Wisp. */
  card: { brand: string; last4: string } | null;
  checkoutCancelled: boolean;
};

type Result = { ok: true; kind: "redirect"; url: string } | { ok: true; kind: "changed"; plan: PlanId; message: string } | { ok: false; error: string; checkout?: boolean };

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });
const brandName = (brand: string) => (brand === "amex" ? "American Express" : brand.charAt(0).toUpperCase() + brand.slice(1));

/** The two plans next to each other and, under the other one, the button that switches to it. */
export function PlanPicker({ current, mode, testMode, status, periodEnd, cancelScheduled, card, checkoutCancelled }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<PlanId | "checkout" | null>(null);
  const [confirmFree, setConfirmFree] = useState(false);
  const [error, setError] = useState<{ message: string; checkout: boolean } | null>(null);
  const demo = mode === "demo" || status === "demo";
  const end = periodEnd ? dateFmt.format(new Date(periodEnd)) : null;

  async function choose(target: PlanId) {
    setBusy(target);
    setError(null);
    try {
      const res = await fetch("/api/billing/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: target }) });
      const out = (await res.json().catch(() => ({ ok: false, error: `Request failed (${res.status})` }))) as Result;
      if (!out.ok) {
        setError({ message: out.error, checkout: Boolean(out.checkout) });
        return;
      }
      if (out.kind === "redirect") {
        window.location.assign(out.url); // Stripe's checkout page
        return;
      }
      setConfirmFree(false);
      if (target === "pro" && current === "free" && mode === "stripe") {
        // Paid with the saved card: show it on Billing, like a return from Stripe's page.
        router.push("/app?account=billing&checkout=success");
        return;
      }
      toast.success("Plan updated", out.message);
      router.refresh();
    } catch {
      setError({ message: "Network error. Please try again.", checkout: false });
    } finally {
      setBusy(null);
    }
  }

  async function payOnStripe() {
    setBusy("checkout");
    const res = await fetch("/api/billing/checkout", { method: "POST" });
    const out = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !out.url) {
      setBusy(null);
      setError({ message: out.error ?? "Could not open Stripe's page.", checkout: false });
      return;
    }
    window.location.assign(out.url);
  }

  const moving = current === "free" || cancelScheduled; // Pro is the one that can be chosen
  return (
    <>
      {checkoutCancelled && (
        <Notice tone="neutral" className="mb-5">
          Checkout cancelled. Nothing was charged.
        </Notice>
      )}
      {error && (
        <Notice tone="danger" role="alert" className="mb-5">
          <span>{error.message}</span>
          {error.checkout && (
            <span className="mt-3 block">
              <Button size="sm" onClick={payOnStripe} loading={busy === "checkout"}>
                Pay on Stripe&apos;s page
              </Button>
            </span>
          )}
        </Notice>
      )}

      <PlanCards
        current={current}
        note={cancelScheduled ? `Yours until ${end ?? "the period ends"}` : undefined}
        actions={{
          free: moving ? null : (
            <FreeAction
              demo={demo}
              mode={mode}
              end={end}
              confirm={confirmFree}
              busy={busy}
              onAsk={() => setConfirmFree(true)}
              onCancel={() => setConfirmFree(false)}
              onChoose={() => choose("free")}
            />
          ),
          pro: moving ? (
            <ProAction resuming={current === "pro"} mode={mode} testMode={testMode} demo={demo} card={card} busy={busy} onChoose={() => choose("pro")} />
          ) : null,
        }}
      />

      <p className="mt-6 px-1 text-[15px] leading-relaxed text-fg-2">
        Both come with the website chat, the playground, the inbox and the API. Pro is charged when you switch, then on the same day every month. Go back to Free at any time: you keep Pro until the end of the month you paid for, and nothing is
        deleted, but you can&apos;t add more than Free allows.
      </p>
    </>
  );
}

/** Choosing Pro: what the button does depends on how this server takes payments and whether a card is saved. */
function ProAction({
  resuming,
  mode,
  testMode,
  demo,
  card,
  busy,
  onChoose,
}: {
  /** Pro is set to end; choosing it again keeps it. */
  resuming: boolean;
  mode: Props["mode"];
  testMode: boolean;
  demo: boolean;
  card: Props["card"];
  busy: PlanId | "checkout" | null;
  onChoose: () => void;
}) {
  let label = "Switch to Pro";
  let note: string | null = null;
  if (resuming) label = "Keep Pro";
  else if (mode === "off") note = "Payments aren't connected on this server yet.";
  else if (mode === "demo" || demo) note = "Demo billing: nothing is charged.";
  else if (card) {
    label = `Pay $${PLAN_CATALOG.pro.priceMonthly}`;
    note = `With your ${brandName(card.brand)} •••• ${card.last4}.`;
  } else {
    label = "Go to payment";
    note = `You enter a card on Stripe's page.${testMode ? " Test mode: 4242 4242 4242 4242." : ""}`;
  }
  return (
    <>
      <Button variant="light" size="lg" onClick={onChoose} loading={busy === "pro"} disabled={!resuming && mode === "off"} className="w-full">
        {label}
      </Button>
      {note && <p className="mt-3 text-center text-[15px] leading-snug">{note}</p>}
    </>
  );
}

/** Going back to Free: says what will happen, and asks once. */
function FreeAction({
  demo,
  mode,
  end,
  confirm,
  busy,
  onAsk,
  onCancel,
  onChoose,
}: {
  demo: boolean;
  mode: Props["mode"];
  end: string | null;
  confirm: boolean;
  busy: PlanId | "checkout" | null;
  onAsk: () => void;
  onCancel: () => void;
  onChoose: () => void;
}) {
  if (!confirm) {
    return (
      <Button variant="outline" size="lg" onClick={onAsk} className="w-full">
        Switch to Free
      </Button>
    );
  }
  return (
    <div>
      <p className="text-[15px] leading-relaxed text-fg-2">
        {mode === "stripe" && !demo
          ? `No more payments. Pro stays until ${end ?? "the end of the month you paid for"}, then your account moves to Free.`
          : "Your account moves to Free right away."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={onChoose} loading={busy === "free"}>
          Switch to Free
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy === "free"}>
          Keep Pro
        </Button>
      </div>
    </div>
  );
}
