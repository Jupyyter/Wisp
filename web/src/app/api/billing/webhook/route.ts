import { handleStripeEvent, stripe } from "@/lib/billing";
import { env } from "@/lib/env";

/**
 * POST /api/billing/webhook — Stripe sends subscription lifecycle events here.
 * Local testing: `stripe listen --forward-to localhost:3000/api/billing/webhook`
 */
export async function POST(req: Request) {
  if (!env.stripeWebhookSecret) return Response.json({ error: "STRIPE_WEBHOOK_SECRET is not set" }, { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "missing stripe-signature header" }, { status: 400 });

  const rawBody = await req.text(); // signature is computed over the exact bytes
  let event;
  try {
    event = stripe().webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  } catch (err) {
    return Response.json({ error: `invalid signature: ${err instanceof Error ? err.message : err}` }, { status: 400 });
  }

  try {
    await handleStripeEvent(event);
  } catch (err) {
    console.error("[stripe webhook]", event.type, err);
    return Response.json({ error: "handler failed" }, { status: 500 }); // Stripe retries
  }
  return Response.json({ received: true });
}
