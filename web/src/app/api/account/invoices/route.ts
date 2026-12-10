import { getBillingAccount, listInvoices } from "@/lib/billing";
import { getSession } from "@/lib/session";

/** GET /api/account/invoices — the account's recent invoices from Stripe (Billing tab). */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });
  const invoices = await listInvoices(await getBillingAccount(session.user.id));
  return Response.json({ invoices }, { headers: { "Cache-Control": "private, no-store" } });
}
