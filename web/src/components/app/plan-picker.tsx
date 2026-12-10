"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Notice } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { PLAN_CATALOG, PLAN_ORDER, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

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

/** The two plans side by side, what each gives, and the button that switches to it. */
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

  return (
    <>
      {checkoutCancelled && (
        <Notice tone="neutral" className="mt-6">
          Checkout cancelled — nothing was charged.
        </Notice>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {PLAN_ORDER.map((id) => {
          const p = PLAN_CATALOG[id];
          const mine = current === id;
          return (
            <section
              key={id}
              aria-labelledby={`plan-${id}`}
              className={cn("flex flex-col rounded-3xl border-[1.5px] bg-surface p-6 sm:p-7", mine ? "border-brand" : "border-line")}
            >
              <div className="flex min-h-7 items-center justify-between gap-3">
                <h2 id={`plan-${id}`} className="text-lg font-semibold tracking-[-0.01em] text-fg">
                  {p.name}
                </h2>
                {mine && <Badge tone="brand">{cancelScheduled && id === "pro" ? `Your plan until ${end ?? "the period ends"}` : "Your plan"}</Badge>}
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-[2.75rem] font-light leading-none tracking-[-0.035em] text-fg">${p.priceMonthly}</span>
                <span className="text-sm text-fg-3">per month</span>
              </div>
              <p className="mt-3 text-sm text-fg-3">{p.tagline}</p>
              <ul className="mt-6 flex-1 space-y-2.5 border-t border-line pt-6 text-[15px] text-fg-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand-text" strokeWidth={2.25} /> {f}
                  </li>
                ))}
              </ul>
              <div className="mt-7">
                {id === "pro" ? (
                  <ProAction
                    current={current}
                    mode={mode}
                    testMode={testMode}
                    demo={demo}
                    cancelScheduled={cancelScheduled}
                    card={card}
                    busy={busy}
                    onChoose={() => choose("pro")}
                  />
                ) : (
                  <FreeAction
                    current={current}
                    demo={demo}
                    mode={mode}
                    end={end}
                    cancelScheduled={cancelScheduled}
                    confirm={confirmFree}
                    busy={busy}
                    onAsk={() => setConfirmFree(true)}
                    onCancel={() => setConfirmFree(false)}
                    onChoose={() => choose("free")}
                  />
                )}
              </div>
            </section>
          );
        })}
      </div>

      {error && (
        <Notice tone="danger" role="alert" className="mt-5">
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

      <section className="mt-10 max-w-2xl" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
          How paying works
        </h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-fg-3">
          <li>Pro is paid monthly. The first month is charged when you switch, then it renews on the same day every month with your saved card.</li>
          <li>Switching back to Free stops the payments. You keep Pro until the end of the month you paid for.</li>
          <li>Nothing is deleted when you go down to Free, but you can&apos;t add more than its limits allow.</li>
        </ul>
      </section>
    </>
  );
}

function ProAction({
  current,
  mode,
  testMode,
  demo,
  cancelScheduled,
  card,
  busy,
  onChoose,
}: {
  current: PlanId;
  mode: Props["mode"];
  testMode: boolean;
  demo: boolean;
  cancelScheduled: boolean;
  card: Props["card"];
  busy: PlanId | "checkout" | null;
  onChoose: () => void;
}) {
  if (current === "pro" && !cancelScheduled) {
    return (
      <Button variant="outline" className="w-full" disabled>
        Your plan
      </Button>
    );
  }
  if (current === "pro") {
    return (
      <Button className="w-full" onClick={onChoose} loading={busy === "pro"}>
        Keep Pro
      </Button>
    );
  }
  if (mode === "off") {
    return (
      <>
        <Button className="w-full" disabled>
          Switch to Pro
        </Button>
        <p className="mt-2.5 text-center text-[13px] text-warn-text">Payments aren&apos;t connected on this server yet.</p>
      </>
    );
  }
  if (mode === "demo" || demo) {
    return (
      <>
        <Button className="w-full" onClick={onChoose} loading={busy === "pro"}>
          Switch to Pro
        </Button>
        <p className="mt-2.5 text-center text-[13px] text-fg-3">Demo billing: nothing is charged.</p>
      </>
    );
  }
  if (card) {
    return (
      <>
        <Button className="w-full" onClick={onChoose} loading={busy === "pro"}>
          Pay ${PLAN_CATALOG.pro.priceMonthly} and switch to Pro
        </Button>
        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[13px] text-fg-3">
          <CreditCard className="size-3.5" strokeWidth={1.75} /> Charged to your {brandName(card.brand)} •••• {card.last4}
        </p>
      </>
    );
  }
  return (
    <>
      <Button className="w-full" onClick={onChoose} loading={busy === "pro"}>
        Continue to payment
      </Button>
      <p className="mt-2.5 text-center text-[13px] text-fg-3">
        You enter a card on Stripe&apos;s secure page; it&apos;s saved for the monthly payments.
        {testMode && " Test mode: 4242 4242 4242 4242."}
      </p>
    </>
  );
}

function FreeAction({
  current,
  demo,
  mode,
  end,
  cancelScheduled,
  confirm,
  busy,
  onAsk,
  onCancel,
  onChoose,
}: {
  current: PlanId;
  demo: boolean;
  mode: Props["mode"];
  end: string | null;
  cancelScheduled: boolean;
  confirm: boolean;
  busy: PlanId | "checkout" | null;
  onAsk: () => void;
  onCancel: () => void;
  onChoose: () => void;
}) {
  if (current === "free") {
    return (
      <Button variant="outline" className="w-full" disabled>
        Your plan
      </Button>
    );
  }
  if (cancelScheduled) {
    return (
      <Button variant="outline" className="w-full" disabled>
        Starts on {end ?? "the end of the period"}
      </Button>
    );
  }
  if (!confirm) {
    return (
      <Button variant="outline" className="w-full" onClick={onAsk}>
        Switch to Free
      </Button>
    );
  }
  const later = mode === "stripe" && !demo;
  return (
    <div className="space-y-3 rounded-2xl bg-surface-2 p-4">
      <p className="text-[13px] leading-relaxed text-fg-2">
        {later
          ? `No more payments. Pro stays active until ${end ?? "the end of the month you paid for"}, then your account moves to Free.`
          : "Your account moves to Free right away."}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={onChoose} loading={busy === "free"}>
          Switch to Free
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy === "free"}>
          Keep Pro
        </Button>
      </div>
    </div>
  );
}
