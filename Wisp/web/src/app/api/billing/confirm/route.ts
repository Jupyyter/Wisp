import { billingMode, billingReturnPath, confirmCheckout } from "@/lib/billing";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

/**
 * GET /api/billing/confirm?session_id=cs_…
 *
 * Stripe Checkout sends the customer here after paying. The session is read
 * back from Stripe and applied to the account, then the browser continues to
 * the app with the account popup open on Billing — so the plan is already Pro
 * when it appears, with or without a webhook.
 */
export async function GET(req: Request) {
  const to = (path: string) => Response.redirect(new URL(path, env.appUrl), 303);

  const session = await getSession();
  // Signed out (e.g. Checkout was finished in another browser): the Billing
  // tab re-syncs with Stripe after sign-in.
  if (!session) return to(`/login?next=${encodeURIComponent(billingReturnPath())}`);

  const sessionId = new URL(req.url).searchParams.get("session_id");
  if (billingMode() !== "stripe" || !sessionId) return to(billingReturnPath());

  try {
    const outcome = await confirmCheckout(session.user.id, sessionId);
    return to(billingReturnPath(`&checkout=${outcome}`));
  } catch (err) {
    console.error("[billing] could not confirm checkout:", err);
    return to(billingReturnPath("&checkout=pending"));
  }
}
