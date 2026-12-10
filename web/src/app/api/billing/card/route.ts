import { billingMode, createCardSetupSession, describeStripeError, removeCard } from "@/lib/billing";
import { getSession } from "@/lib/session";

/**
 * POST /api/billing/card — returns the URL of Stripe's page for entering a
 * card. The card is saved to the signed-in account when Stripe sends the
 * browser back (see ./confirm). Adding a card replaces the one saved before.
 */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: "You are signed out. Sign in again." }, { status: 401 });
  if (billingMode() !== "stripe") return Response.json({ error: "Cards are saved through Stripe, which isn't connected on this server." }, { status: 409 });
  try {
    return Response.json({ url: await createCardSetupSession(session.user) });
  } catch (err) {
    console.error("[billing] could not open the card page:", err);
    return Response.json({ error: describeStripeError(err) }, { status: 502 });
  }
}

/** DELETE /api/billing/card — forgets the saved card (not while Pro is set to renew with it). */
export async function DELETE() {
  const session = await getSession();
  if (!session) return Response.json({ error: "You are signed out. Sign in again." }, { status: 401 });
  if (billingMode() !== "stripe") return Response.json({ ok: true });
  try {
    const result = await removeCard(session.user);
    return Response.json(result, { status: result.ok ? 200 : 409 });
  } catch (err) {
    console.error("[billing] could not remove the card:", err);
    return Response.json({ ok: false, error: describeStripeError(err) }, { status: 502 });
  }
}
