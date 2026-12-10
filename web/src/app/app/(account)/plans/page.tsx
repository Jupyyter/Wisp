import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CleanUrl } from "@/components/app/clean-url";
import { PlanPicker } from "@/components/app/plan-picker";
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
    <>
      {cancelled && <CleanUrl path="/app/plans" />}
      <Link href="/app?account=billing" className="-ml-2 mb-6 inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg">
        <ArrowLeft className="size-4" /> Billing
      </Link>
      <h1 className="title text-[2.25rem] text-fg">Plans</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-fg-3">
        One plan covers every project you own, whoever works in it. The limits are for all of your projects together.
      </p>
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
    </>
  );
}
