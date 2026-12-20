import type { Metadata } from "next";
import { BackToBilling } from "@/components/app/back-to-billing";
import { CleanUrl } from "@/components/app/clean-url";
import { Scroll } from "@/components/app/panes";
import { PlanPicker } from "@/components/app/plan-picker";
import { PageHeader } from "@/components/ui/card";
import { billingMode, getBillingAccount, isStripeTestMode, refreshSubscription, savedCard } from "@/lib/billing";
import { toPlanId } from "@/lib/plans";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Plans" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The Plans page ("Change plan" in Account settings → Billing): what each plan
 * gives, and switching — paying for Pro with the saved card or on Stripe's
 * page, or going back to Free at the end of the paid month.
 */
export default async function PlansPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  // Straight from Stripe, so the page never offers to pay for something already paid.
  const account = await refreshSubscription(await getBillingAccount(user.id), { force: true });
  const card = await savedCard(account);
  const plan = toPlanId(account.plan);
  const cancelled = sp.checkout === "cancelled";

  return (
    <Scroll className="mx-auto max-w-[64rem]">
      {cancelled && <CleanUrl path="/app/plans" />}
      <BackToBilling className="-ml-1 mb-3 inline-flex h-10 items-center gap-2 rounded-xl px-3 text-[15px] font-[600] text-fg-2 transition-colors hover:bg-bg hover:text-fg" />
      <PageHeader title="Plans" description="One plan covers every chatbot you own, whoever manages it with you." />
      <PlanPicker
        current={plan}
        mode={billingMode()}
        testMode={isStripeTestMode()}
        status={account.subscriptionStatus}
        periodEnd={account.currentPeriodEnd?.toISOString() ?? null}
        cancelScheduled={plan === "pro" && account.cancelAtPeriodEnd}
        card={card ? { brand: card.brand, last4: card.last4 } : null}
        checkoutCancelled={cancelled}
      />
    </Scroll>
  );
}
