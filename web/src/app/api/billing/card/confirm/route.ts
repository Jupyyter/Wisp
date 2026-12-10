import { billingMode, billingReturnPath, confirmCardSetup } from "@/lib/billing";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

/**
 * GET /api/billing/card/confirm?session_id=cs_…
 *
 * Stripe sends the browser here after a card was entered on its page. The
 * session is read back from Stripe, the card is saved to the account, and the
 * account popup opens on Billing showing it.
 */
export async function GET(req: Request) {
  const to = (path: string) => Response.redirect(new URL(path, env.appUrl), 303);

  const session = await getSession();
  if (!session) return to(`/login?next=${encodeURIComponent(billingReturnPath())}`);

  const sessionId = new URL(req.url).searchParams.get("session_id");
  if (billingMode() !== "stripe" || !sessionId) return to(billingReturnPath());

  try {
    const outcome = await confirmCardSetup(session.user.id, sessionId);
    return to(billingReturnPath(`&card=${outcome}`));
  } catch (err) {
    console.error("[billing] could not save the card:", err);
    return to(billingReturnPath("&card=pending"));
  }
}
