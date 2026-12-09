import { billingMode, confirmCheckout } from "@/lib/billing";
import { env } from "@/lib/env";
import { getContext } from "@/lib/session";

/**
 * GET /api/billing/confirm?session_id=cs_…
 *
 * Stripe Checkout sends the customer here after paying. The session is read
 * back from Stripe and applied to the workspace, then the browser continues to
 * the billing page — so the plan is already Pro when the page appears, with or
 * without a webhook.
 */
export async function GET(req: Request) {
  const to = (path: string) => Response.redirect(new URL(path, env.appUrl), 303);

  const ctx = await getContext();
  // Signed out (e.g. Checkout was finished in another browser): the billing
  // page re-syncs with Stripe after sign-in.
  if (!ctx) return to("/login?next=/app/billing");

  const sessionId = new URL(req.url).searchParams.get("session_id");
  if (billingMode() !== "stripe" || !sessionId) return to("/app/billing");

  try {
    const outcome = await confirmCheckout(ctx.workspace, sessionId);
    return to(`/app/billing?checkout=${outcome}`);
  } catch (err) {
    console.error("[billing] could not confirm checkout:", err);
    return to("/app/billing?checkout=pending");
  }
}
