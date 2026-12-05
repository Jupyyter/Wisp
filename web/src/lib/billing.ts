import "server-only";
import Stripe from "stripe";
import { and, count, eq, gte, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { PLAN_CATALOG, toPlanId, type PlanId } from "@/lib/plans";

/* ------------------------------------------------------------------ */
/* Billing mode                                                        */
/* ------------------------------------------------------------------ */

/**
 * stripe — real Stripe Checkout / Customer Portal (use test-mode keys for demos)
 * demo   — no Stripe keys: plan changes apply instantly and nothing is charged
 * off    — no Stripe keys and BILLING_DEMO=false: plans are read-only
 */
export type BillingMode = "stripe" | "demo" | "off";

export function billingMode(): BillingMode {
  if (env.stripeSecretKey && env.stripePriceProId) return "stripe";
  return env.billingDemoAllowed ? "demo" : "off";
}

/** True for Stripe test-mode / sandbox keys (nothing is really charged). */
export function isStripeTestMode() {
  return env.stripeSecretKey.startsWith("sk_test_");
}

export function planFor(workspace: { plan: string }): PlanId {
  return toPlanId(workspace.plan);
}

/* ------------------------------------------------------------------ */
/* Usage + quotas                                                      */
/* ------------------------------------------------------------------ */

export async function getUsage(workspaceId: string) {
  const [[sources], [messages]] = await Promise.all([
    db.select({ n: count() }).from(schema.sources).where(eq(schema.sources.workspaceId, workspaceId)),
    db
      .select({ n: count() })
      .from(schema.messages)
      .innerJoin(schema.conversations, eq(schema.conversations.id, schema.messages.conversationId))
      .where(
        and(
          eq(schema.conversations.workspaceId, workspaceId),
          eq(schema.messages.role, "user"),
          gte(schema.messages.createdAt, dsql`date_trunc('month', now())`),
        ),
      ),
  ]);
  return { sources: Number(sources.n), messagesThisMonth: Number(messages.n) };
}

/** Returns an error message when the workspace may not add another source. */
export async function checkSourceQuota(workspace: { id: string; plan: string }) {
  const plan = PLAN_CATALOG[planFor(workspace)];
  const { sources } = await getUsage(workspace.id);
  if (sources >= plan.sources) {
    return `The ${plan.name} plan allows ${plan.sources} sources. Switch to Pro on the Billing page for unlimited sources.`;
  }
  return null;
}

/** Returns an error message when the workspace is over its monthly message quota. */
export async function checkMessageQuota(workspace: { id: string; plan: string }) {
  const plan = PLAN_CATALOG[planFor(workspace)];
  const { messagesThisMonth } = await getUsage(workspace.id);
  if (messagesThisMonth >= plan.messagesPerMonth) {
    return `This workspace reached its monthly limit of ${plan.messagesPerMonth.toLocaleString("en-US")} messages on the ${plan.name} plan.`;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Stripe                                                              */
/* ------------------------------------------------------------------ */

let stripeClient: Stripe | null = null;
export function stripe(): Stripe {
  if (!env.stripeSecretKey) throw new Error("STRIPE_SECRET_KEY is not set");
  if (!stripeClient) {
    // STRIPE_API_BASE points the SDK at a local stripe-mock server in tests.
    const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
    stripeClient = new Stripe(
      env.stripeSecretKey,
      base ? { host: base.hostname, port: Number(base.port) || undefined, protocol: base.protocol === "http:" ? "http" : "https" } : undefined,
    );
  }
  return stripeClient;
}

/** Finds or creates the Stripe customer for a workspace and stores its id. */
export async function ensureCustomer(workspace: schema.Workspace, email: string) {
  if (workspace.stripeCustomerId) return workspace.stripeCustomerId;
  const customer = await stripe().customers.create({
    email,
    name: workspace.name,
    metadata: { workspaceId: workspace.id },
  });
  await db.update(schema.workspaces).set({ stripeCustomerId: customer.id }).where(eq(schema.workspaces.id, workspace.id));
  return customer.id;
}

/** Creates a Stripe Checkout session for the Pro subscription. */
export async function createCheckoutSession(workspace: schema.Workspace, email: string) {
  const customer = await ensureCustomer(workspace, email);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: env.stripePriceProId, quantity: 1 }],
    success_url: `${env.appUrl}/app/billing?checkout=success`,
    cancel_url: `${env.appUrl}/app/billing?checkout=cancelled`,
    client_reference_id: workspace.id,
    subscription_data: { metadata: { workspaceId: workspace.id } },
    allow_promotion_codes: true,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout URL");
  return session.url;
}

/** Creates a Customer Portal session (payment method, invoices). */
export async function createPortalSession(workspace: schema.Workspace, email: string) {
  const customer = await ensureCustomer(workspace, email);
  const session = await stripe().billingPortal.sessions.create({
    customer,
    return_url: `${env.appUrl}/app/billing`,
  });
  return session.url;
}

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

/** Writes the subscription state coming from Stripe into the workspace row. */
export async function syncSubscription(subscription: Stripe.Subscription) {
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const workspaceId = subscription.metadata?.workspaceId;
  const periodEnd = subscription.items.data[0]?.current_period_end;
  const status = subscription.status;
  const active = ACTIVE_STATUSES.has(status);

  const where = workspaceId ? eq(schema.workspaces.id, workspaceId) : eq(schema.workspaces.stripeCustomerId, customerId);

  await db
    .update(schema.workspaces)
    .set({
      plan: active ? "pro" : "free",
      stripeCustomerId: customerId,
      stripeSubscriptionId: active ? subscription.id : null,
      subscriptionStatus: status,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      cancelAtPeriodEnd: active ? Boolean(subscription.cancel_at_period_end) : false,
    })
    .where(where);
}

/** Handles a verified Stripe event. Idempotent: every handler re-reads state from Stripe's payload. */
export async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode !== "subscription" || !session.subscription) return;
      const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
      await syncSubscription(await stripe().subscriptions.retrieve(subId));
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      await syncSubscription(event.data.object);
      return;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (customerId) {
        await db.update(schema.workspaces).set({ subscriptionStatus: "past_due" }).where(eq(schema.workspaces.stripeCustomerId, customerId));
      }
      return;
    }
    default:
      return; // ignore everything else
  }
}

/* ------------------------------------------------------------------ */
/* Changing plans (the "Adjust plan" dialog)                           */
/* ------------------------------------------------------------------ */

export type PlanChangeResult =
  | { ok: true; kind: "redirect"; url: string }
  | { ok: true; kind: "changed"; plan: PlanId; message: string }
  | { ok: false; error: string };

export async function changePlan(workspace: schema.Workspace, email: string, target: PlanId): Promise<PlanChangeResult> {
  const mode = billingMode();
  const current = planFor(workspace);

  if (mode === "off") {
    return { ok: false, error: "Billing is not enabled on this server (no Stripe keys and BILLING_DEMO=false)." };
  }

  if (mode === "demo") {
    if (target === current) return { ok: true, kind: "changed", plan: current, message: `You're already on ${PLAN_CATALOG[current].name}.` };
    await db
      .update(schema.workspaces)
      .set({
        plan: target,
        subscriptionStatus: target === "pro" ? "demo" : null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      })
      .where(eq(schema.workspaces.id, workspace.id));
    return { ok: true, kind: "changed", plan: target, message: `Switched to ${PLAN_CATALOG[target].name}. Demo billing — nothing was charged.` };
  }

  // ---- Stripe ----
  const subId = workspace.stripeSubscriptionId;

  if (target === "pro") {
    if (current === "pro" && subId && workspace.cancelAtPeriodEnd) {
      // A downgrade was scheduled: undo it.
      const sub = await stripe().subscriptions.update(subId, { cancel_at_period_end: false });
      await syncSubscription(sub);
      return { ok: true, kind: "changed", plan: "pro", message: "Your Pro plan will keep renewing." };
    }
    if (current === "pro") return { ok: true, kind: "changed", plan: "pro", message: "You're already on Pro." };
    return { ok: true, kind: "redirect", url: await createCheckoutSession(workspace, email) };
  }

  // target === "free"
  if (current === "free") {
    return { ok: true, kind: "changed", plan: "free", message: "You're already on Free." };
  }
  if (!subId) {
    // Pro without a Stripe subscription (granted in demo mode earlier): just switch.
    await db
      .update(schema.workspaces)
      .set({ plan: "free", subscriptionStatus: null, currentPeriodEnd: null, cancelAtPeriodEnd: false })
      .where(eq(schema.workspaces.id, workspace.id));
    return { ok: true, kind: "changed", plan: "free", message: "Switched to Free." };
  }
  const sub = await stripe().subscriptions.update(subId, { cancel_at_period_end: true });
  await syncSubscription(sub);
  const end = sub.items.data[0]?.current_period_end;
  const when = end ? new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(end * 1000)) : "the end of the billing period";
  return { ok: true, kind: "changed", plan: "pro", message: `Your plan switches to Free on ${when}. Pro stays active until then.` };
}
