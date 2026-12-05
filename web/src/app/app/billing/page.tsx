import { AdjustPlan } from "@/components/app/adjust-plan";
import { Badge, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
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

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Current plan"
            description={plan.tagline}
            action={
              <div className="flex items-center gap-1.5">
                {cancelScheduled && <Badge tone="warn">Ends {periodEnd ?? "soon"}</Badge>}
                <Badge tone={planId === "pro" ? "brand" : "neutral"}>{plan.name}</Badge>
              </div>
            }
          />
          <CardBody>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-3xl font-semibold tracking-tight text-fg">{priceLabel(plan)}</div>
                <p className="mt-1 text-sm text-fg-3">{statusLine}</p>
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
            <ul className="mt-5 grid gap-x-6 gap-y-1.5 border-t border-line pt-4 text-sm text-fg-2 sm:grid-cols-2">
              {plan.features.map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span className="size-1 rounded-full bg-brand" /> {f}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Usage this month" description="Message limits reset on the 1st." />
          <CardBody className="space-y-5">
            <Meter label="Sources" used={usage.sources} limit={plan.sources} />
            <Meter label="Messages" used={usage.messagesThisMonth} limit={plan.messagesPerMonth} />
          </CardBody>
        </Card>
      </div>

      <p className="mt-5 text-xs leading-relaxed text-fg-3">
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

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const unlimited = !Number.isFinite(limit);
  const pct = unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const tone = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warn" : "bg-brand";
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="font-medium text-fg">{label}</span>
        <span className="tabular-nums text-fg-3">
          {used.toLocaleString("en-US")} / {unlimited ? "Unlimited" : limit.toLocaleString("en-US")}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={unlimited ? undefined : pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${unlimited ? Math.min(100, used > 0 ? 6 : 0) : Math.max(pct, used > 0 ? 2 : 0)}%` }} />
      </div>
    </div>
  );
}
