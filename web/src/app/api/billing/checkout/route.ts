import { createCheckoutSession, billingMode, describeStripeError } from "@/lib/billing";
import { getContext } from "@/lib/session";

/** POST /api/billing/checkout — starts a Stripe Checkout session for the Pro plan. */
export async function POST() {
  const ctx = await getContext();
  if (!ctx) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (ctx.workspace.role !== "owner") return Response.json({ error: "Only the workspace owner can manage billing." }, { status: 403 });
  if (billingMode() !== "stripe") return Response.json({ error: "Stripe is not configured on this server" }, { status: 503 });
  try {
    const url = await createCheckoutSession(ctx.workspace, ctx.user.email);
    return Response.json({ url });
  } catch (err) {
    console.error("[billing] checkout failed:", err);
    return Response.json({ error: describeStripeError(err) }, { status: 502 });
  }
}
