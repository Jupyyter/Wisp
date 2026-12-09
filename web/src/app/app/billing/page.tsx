import { Check, ExternalLink } from "lucide-react";
import { AdjustPlan } from "@/components/app/adjust-plan";
import { CleanUrl } from "@/components/app/clean-url";
import { Badge, PageHeader } from "@/components/ui/card";
import { Code, Notice } from "@/components/ui/input";
import { billingMode, getUsage, isStripeTestMode, listInvoices, planFor, refreshSubscription } from "@/lib/billing";
import { PLAN_CATALOG, priceLabel, toPlanId } from "@/lib/plans";
import { requireContext } from "@/lib/session";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export default async function BillingPage({ searchParams }: { searchParams: SearchParams }) {
  const context = await requireContext();
  // Without a webhook (running locally) Stripe is asked directly, at most every few seconds.
  const workspace = await refreshSubscription(context.workspace);
  const sp = await searchParams;
  const checkout = typeof sp.checkout === "string" ? sp.checkout : null;
  const adjust = typeof sp.adjust === "string" ? toPlanId(sp.adjust) : null;

  const planId = planFor(workspace);
  const plan = PLAN_CATALOG[planId];
  const [usage, invoices] = await Promise.all([getUsage(workspace.id), listInvoices(workspace)]);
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

      {/* One-time messages after Stripe Checkout; the query string is dropped once shown. */}
      {checkout && <CleanUrl path="/app/billing" />}
      {checkout === "success" && (
        <Notice tone="ok" className="mb-5">
          <strong>Welcome to Pro.</strong> The payment went through and the plan is active.
        </Notice>
      )}
      {checkout === "pending" && (
        <Notice tone="info" className="mb-5">
          Stripe is still confirming the payment. The plan switches to Pro as soon as it does; reload this page in a moment.
        </Notice>
      )}
      {checkout === "invalid" && (
        <Notice tone="danger" className="mb-5">
          That checkout link doesn&apos;t belong to this workspace, so nothing changed.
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
                <Check className="mt-0.5 size-4 shrink-0 text-frame-accent" strokeWidth={2.25} aria-hidden /> {f}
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

      {invoices.length > 0 && (
        <section className="mt-12" aria-labelledby="invoices-heading">
          <h2 id="invoices-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
            Invoices
          </h2>
          <p className="mt-0.5 text-sm text-fg-3">From Stripe, newest first.</p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[13px] text-fg-3">
                  <th className="px-5 py-3 font-[550]">Date</th>
                  <th className="px-5 py-3 font-[550]">Number</th>
                  <th className="px-5 py-3 text-right font-[550]">Amount</th>
                  <th className="px-5 py-3 font-[550]">Status</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-3 tabular-nums text-fg-2">{dateFmt.format(new Date(inv.date))}</td>
                    <td className="px-5 py-3 text-fg-2">{inv.number ?? "—"}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-fg">{inv.amount}</td>
                    <td className="px-5 py-3">
                      <Badge tone={inv.status === "paid" ? "ok" : inv.status === "open" ? "warn" : "neutral"} dot>
                        {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {inv.url && (
                        <a href={inv.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-[550] text-brand-text hover:underline">
                          Open <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="mt-8 max-w-3xl text-[13px] leading-relaxed text-fg-3">
        {mode === "stripe" &&
          (testMode
            ? "Payments run through Stripe in test mode — no real money moves. Use card 4242 4242 4242 4242 with any future date and CVC."
            : "Payments are processed securely by Stripe. Card details never touch this server.")}
        {mode === "demo" && "This server runs demo billing (BILLING_DEMO=true): plans switch instantly without payment. Add a Stripe test key to .env to use real Stripe Checkout."}
        {mode === "off" && (
          <>
            Payments aren&apos;t connected on this server yet. Add a Stripe test key (<Code>STRIPE_SECRET_KEY=sk_test_…</Code>) to <Code>.env</Code> and restart to enable
            upgrades; nothing is really charged in test mode.
          </>
        )}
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
