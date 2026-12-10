import { changePlan, describeStripeError } from "@/lib/billing";
import { getSession } from "@/lib/session";

/**
 * POST /api/billing/plan  { plan: "free" | "pro" }
 * Changes the signed-in account's plan (the Plans page). Depending on the
 * billing mode and on whether a card is saved, it pays with that card, returns
 * a Stripe Checkout URL to redirect to, or applies the change directly.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: "You are signed out. Sign in again." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { plan?: string } | null;
  if (body?.plan !== "free" && body?.plan !== "pro") {
    return Response.json({ ok: false, error: "plan must be \"free\" or \"pro\"" }, { status: 400 });
  }

  try {
    const result = await changePlan(session.user, body.plan);
    return Response.json(result, { status: result.ok ? 200 : 409 });
  } catch (err) {
    console.error("[billing] plan change failed:", err);
    return Response.json({ ok: false, error: describeStripeError(err) }, { status: 502 });
  }
}
