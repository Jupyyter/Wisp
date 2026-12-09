import { Check } from "lucide-react";
import { AdjustPlan } from "@/components/app/adjust-plan";
import { PageHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/input";
import { billingMode, getUsage, isStripeTestMode, planFor } from "@/lib/billing";
import { PLAN_CATALOG, priceLabel, toPlanId } from "@/lib/plans";
import { requireContext } from "@/lib/session";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export default async function BillingPage({ searchParams }: { searchParams: SearchParams }) {
  const { workspace } = await requireContext();
  const sp = await searchParams;
  const checkout = typeof sp.checkout === "string" ? sp.checkout : null;
  const adjust = typeof sp.adjust === "string" ? toPlanId(sp.adjust) : null;

  const planId = planFor(workspace);
  const plan = PLAN_CATALOG[planId];
  const usage = await getUsage(workspace.id);
  const mode = billingMode();
  const testMode = isStripeTestMode();
  const periodEnd = workspace.currentPeriodEnd ? dateFmt.format(workspace.currentPeriodEnd) : null;
  const cancelScheduled = planId === "pro" && workspace.cancelAtPeriodEnd;

  let statusLine: string;
  if (planId === "free") statusLine = "No subscription — you are not being charged.";
  else if (mode === "demo" || workspace.subscriptionStatus === "demo") statusLine = "Demo billing — nothing is charged.";
  else if (cancelScheduled) statusLine = `Switches to Free on ${periodEnd ?? "the end of the billing period"}.`;
  else if (workspace.subscriptionStatus === "past_due") statusLine = "Your last payment failed.";
  else statusLine = periodEnd ? `Renews on ${periodEnd}.` : "Subscription active.";

  return (
    <>
      <PageHeader title="Billing" description="Your plan and how much of it you're using." />

      {checkout === "success" && (
        <Notice tone="ok" className="mb-5">
          Payment received — your plan updates as soon as Stripe confirms the subscription (usually within seconds). Refresh if you don&apos;t see Pro yet.
        </Notice>
      )}
      {checkout === "cancelled" && (
        <Notice tone="neutral" className="mb-5">
          Checkout cancelled — nothing was charged.
        </Notice>
      )}
      {workspace.subscriptionStatus === "past_due" && (
        <Notice tone="danger" className="mb-5">
          Your last payment failed. Update your card under <strong>Invoices &amp; payment</strong> to keep Pro.
        </Notice>
      )}

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
        {/* The plan, as a ticket on the night frame. */}
        <section className="on-frame min-w-0 rounded-3xl bg-frame p-7 text-frame-fg sm:p-8 lg:col-span-7" aria-labelledby="plan-heading">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="plan-heading" className="text-sm text-frame-fg-2">
                Current plan
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <span className="text-2xl font-[450] tracking-[-0.02em]">{plan.name}</span>
                {cancelScheduled && <span className="rounded-full bg-frame-2 px-2.5 py-[3px] text-xs font-[550] text-frame-human">Ends {periodEnd ?? "soon"}</span>}
              </div>
            </div>
            <AdjustPlan
              currentPlan={planId}
              mode={mode}
              testMode={testMode}
              cancelScheduled={cancelScheduled}
              periodEnd={periodEnd}
              hasCustomer={Boolean(workspace.stripeCustomerId)}
              canManage={workspace.role === "owner"}
              initialSelection={adjust && adjust !== planId ? adjust : null}
            />
          </div>

          <div className="mt-8 text-[3.5rem] font-light leading-none tracking-[-0.035em] tabular-nums">{priceLabel(plan)}</div>
          <p className="mt-3 text-[15px] text-frame-fg-2">{statusLine}</p>

          <ul className="mt-8 grid gap-x-6 gap-y-2.5 border-t border-frame-line pt-6 text-sm text-frame-fg-2 sm:grid-cols-2">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-brand-300" strokeWidth={2.25} aria-hidden /> {f}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[13px] text-frame-fg-3">{plan.tagline}</p>
        </section>

        <section className="min-w-0 lg:col-span-5 lg:pt-2" aria-labelledby="usage-heading">
          <h2 id="usage-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
            Usage this month
          </h2>
          <p className="mt-0.5 text-sm text-fg-3">Message limits reset on the 1st.</p>
          <div className="mt-7 space-y-8">
            <Meter label="Sources" used={usage.sources} limit={plan.sources} />
            <Meter label="Messages" used={usage.messagesThisMonth} limit={plan.messagesPerMonth} />
          </div>
        </section>
      </div>

      <p className="mt-8 max-w-3xl text-[13px] leading-relaxed text-fg-3">
        {mode === "stripe" &&
          (testMode
            ? "Payments run through Stripe in test mode — no real money moves. Use card 4242 4242 4242 4242 with any future date and CVC."
            : "Payments are processed securely by Stripe. Card details never touch this server.")}
        {mode === "demo" && "This server runs demo billing: plans switch instantly without payment. Add Stripe test keys to .env to use real Stripe Checkout."}
        {mode === "off" && "Billing is disabled on this server (no Stripe keys and BILLING_DEMO=false), so the plan can't be changed here."}
      </p>
    </>
  );
}

/** How much of a limit is used: the figures, and a thin meter that turns amber at 80% and red when full. */
function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const unlimited = !Number.isFinite(limit);
  const pct = unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const tone = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warn" : "bg-brand";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-fg-2">{label}</span>
        <span className="text-sm tabular-nums text-fg-3">
          {unlimited ? "Unlimited" : `of ${limit.toLocaleString("en-US")}`}
        </span>
      </div>
      <div className="mt-1 text-[2rem] font-light leading-none tracking-[-0.03em] tabular-nums text-fg">{used.toLocaleString("en-US")}</div>
      <div
        className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-valuenow={unlimited ? undefined : pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${unlimited ? Math.min(100, used > 0 ? 6 : 0) : Math.max(pct, used > 0 ? 2 : 0)}%` }} />
      </div>
    </div>
  );
}
