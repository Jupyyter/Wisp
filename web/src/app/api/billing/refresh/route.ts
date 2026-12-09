import { refreshSubscription } from "@/lib/billing";
import { env } from "@/lib/env";
import { getContext } from "@/lib/session";

/**
 * GET /api/billing/refresh — where the Stripe Customer Portal sends people
 * back to. Re-reads the subscription from Stripe (it may have been cancelled
 * or resumed there) and continues to the billing page.
 */
export async function GET() {
  const ctx = await getContext();
  if (ctx) await refreshSubscription(ctx.workspace, { force: true });
  return Response.redirect(new URL(ctx ? "/app/billing" : "/login?next=/app/billing", env.appUrl), 303);
}
