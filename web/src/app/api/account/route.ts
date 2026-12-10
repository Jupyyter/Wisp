import { eq } from "drizzle-orm";
import { accountUsage, billingMode, getBillingAccount, isStripeTestMode, refreshSubscription, savedCard, usageByProject } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { toPlanId } from "@/lib/plans";
import { getSession } from "@/lib/session";

/**
 * GET /api/account — what the account popup shows: the profile, the plan and
 * its billing state, and what the account's projects use. Loaded when the
 * popup opens, so nothing of this is fetched on ordinary page loads.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { user } = session;

  // Without a webhook (running locally) Stripe is asked directly, at most every few seconds.
  const account = await refreshSubscription(await getBillingAccount(user.id));
  const [credentials, usage, projects, card] = await Promise.all([
    db
      .select({ providerId: schema.account.providerId, password: schema.account.password })
      .from(schema.account)
      .where(eq(schema.account.userId, user.id)),
    accountUsage(user.id),
    usageByProject(user.id),
    savedCard(account),
  ]);
  const plan = toPlanId(account.plan);

  return Response.json(
    {
      profile: {
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        image: user.image ?? null,
        hasPassword: credentials.some((c) => c.providerId === "credential" && Boolean(c.password)),
      },
      billing: {
        plan,
        mode: billingMode(),
        testMode: isStripeTestMode(),
        status: account.subscriptionStatus,
        periodEnd: account.currentPeriodEnd?.toISOString() ?? null,
        cancelScheduled: plan === "pro" && account.cancelAtPeriodEnd,
        hasCustomer: Boolean(account.stripeCustomerId),
        // Only what is printed on the card's face; Stripe keeps the rest.
        card: card ? { brand: card.brand, last4: card.last4, expMonth: card.expMonth, expYear: card.expYear } : null,
      },
      usage,
      projects,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
