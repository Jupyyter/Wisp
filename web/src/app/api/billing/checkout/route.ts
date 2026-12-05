import { createCheckoutSession, billingMode } from "@/lib/billing";
import { getContext } from "@/lib/session";

/** POST /api/billing/checkout — starts a Stripe Checkout session for the Pro plan. */
export async function POST() {
  const ctx = await getContext();
  if (!ctx) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (billingMode() !== "stripe") return Response.json({ error: "Stripe is not configured on this server" }, { status: 503 });
  try {
    const url = await createCheckoutSession(ctx.workspace, ctx.user.email);
    return Response.json({ url });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Stripe error" }, { status: 502 });
  }
}
