import { createPortalSession, billingMode, describeStripeError } from "@/lib/billing";
import { getSession } from "@/lib/session";

/** POST /api/billing/portal — opens the Stripe Customer Portal for the signed-in account. */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (billingMode() !== "stripe") return Response.json({ error: "Stripe is not configured on this server" }, { status: 503 });
  try {
    const url = await createPortalSession(session.user);
    return Response.json({ url });
  } catch (err) {
    console.error("[billing] portal failed:", err);
    return Response.json({ error: describeStripeError(err) }, { status: 502 });
  }
}
