import { billingReturnPath, getBillingAccount, refreshSubscription } from "@/lib/billing";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

/**
 * GET /api/billing/refresh — where the Stripe Customer Portal sends people
 * back to. Re-reads the subscription from Stripe (it may have been cancelled
 * or resumed there) and continues to the app with the Billing tab open.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.redirect(new URL(`/login?next=${encodeURIComponent(billingReturnPath())}`, env.appUrl), 303);
  await refreshSubscription(await getBillingAccount(session.user.id), { force: true });
  return Response.redirect(new URL(billingReturnPath(), env.appUrl), 303);
}
