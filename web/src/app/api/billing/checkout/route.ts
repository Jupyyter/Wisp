import { createCheckoutSession, billingMode, describeStripeError } from "@/lib/billing";
import { getSession } from "@/lib/session";

/** POST /api/billing/checkout — starts a Stripe Checkout session for the signed-in account's Pro plan. */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (billingMode() !== "stripe") return Response.json({ error: "Stripe is not configured on this server" }, { status: 503 });
  try {
    const url = await createCheckoutSession(session.user);
    return Response.json({ url });
  } catch (err) {
    console.error("[billing] checkout failed:", err);
    return Response.json({ error: describeStripeError(err) }, { status: 502 });
  }
}
