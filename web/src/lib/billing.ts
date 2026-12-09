import "server-only";
import Stripe from "stripe";
import { and, count, eq, gte, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { billingModeFromEnv, env } from "@/lib/env";
import { PLAN_CATALOG, toPlanId, type PlanId } from "@/lib/plans";

/* ------------------------------------------------------------------ */
/* Billing mode                                                        */
/* ------------------------------------------------------------------ */

/**
 * stripe — STRIPE_SECRET_KEY is set: upgrades go through Stripe Checkout
 *          (with a test-mode key nothing is really charged)
 * demo   — no key and BILLING_DEMO=true: plans switch instantly, no payment
 * off    — no key: the plan dialog explains how to connect Stripe
 */
export type BillingMode = "stripe" | "demo" | "off";

export function billingMode(): BillingMode {
  return billingModeFromEnv();
}

/** True for Stripe test-mode / sandbox keys (nothing is really charged). */
export function isStripeTestMode() {
  return env.stripeSecretKey.includes("_test_");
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
    // STRIPE_API_BASE points the SDK at a local stand-in server in tests.
    const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
    stripeClient = new Stripe(
      env.stripeSecretKey,
      base ? { host: base.hostname, port: Number(base.port) || undefined, protocol: base.protocol === "http:" ? "http" : "https" } : undefined,
    );
  }
  return stripeClient;
}

/** True when Stripe says the object we referred to does not exist (deleted, or from another Stripe account). */
function isMissing(err: unknown) {
  return err instanceof Stripe.errors.StripeError && err.code === "resource_missing";
}

/** A billing problem whose message is written for the person looking at the screen. */
class BillingError extends Error {}

/**
 * Turns an error from the billing code into one sentence that says what to
 * fix. Anything unexpected (a database error, a bug) gets a neutral message —
 * the details belong in the server log, not in the browser.
 */
export function describeStripeError(err: unknown): string {
  if (err instanceof BillingError) return err.message;
  if (err instanceof Stripe.errors.StripeAuthenticationError) {
    return "Stripe rejected STRIPE_SECRET_KEY. Copy the secret key (sk_test_…) from the Stripe dashboard into .env and restart.";
  }
  if (err instanceof Stripe.errors.StripePermissionError) {
    return "This Stripe key is not allowed to do that. Use the standard secret key (sk_test_…), not a restricted key.";
  }
  if (err instanceof Stripe.errors.StripeConnectionError) {
    return "Could not reach Stripe. Check the internet connection and try again.";
  }
  if (err instanceof Stripe.errors.StripeError) return `Stripe: ${err.message}`;
  return "Something went wrong on our side. Please try again in a moment.";
}

/* ---- The Pro price ------------------------------------------------- */

const PRO_LOOKUP_KEY = "wisp_pro_monthly";
let cachedProPrice: string | null = null;

/**
 * The recurring price customers subscribe to.
 *
 * STRIPE_PRICE_PRO wins when it is set. Without it (test mode only) the price
 * is found by its lookup key, or created on first use, so a Stripe test key is
 * the only thing needed to try the whole payment flow.
 */
export async function proPriceId(): Promise<string> {
  if (cachedProPrice) return cachedProPrice;

  const configured = env.stripePriceProId;
  if (configured.startsWith("prod_")) {
    // A product id was pasted instead of a price id — use its default price.
    const product = await stripe().products.retrieve(configured);
    const price = typeof product.default_price === "string" ? product.default_price : product.default_price?.id;
    if (!price) throw new BillingError(`STRIPE_PRICE_PRO is a product id (${configured}) without a default price. Use the price id (price_…) instead.`);
    return (cachedProPrice = price);
  }
  if (configured) return (cachedProPrice = configured);

  if (!isStripeTestMode()) {
    throw new BillingError("STRIPE_PRICE_PRO is required with a live Stripe key: create the Pro price in Stripe and put its id (price_…) in .env.");
  }

  const find = async () => (await stripe().prices.list({ lookup_keys: [PRO_LOOKUP_KEY], active: true, limit: 1 })).data[0]?.id ?? null;
  const existing = await find();
  if (existing) return (cachedProPrice = existing);

  try {
    const created = await stripe().prices.create({
      currency: "usd",
      unit_amount: PLAN_CATALOG.pro.priceMonthly * 100,
      recurring: { interval: "month" },
      lookup_key: PRO_LOOKUP_KEY,
      product_data: { name: "Wisp Pro" },
    });
    console.log(`[billing] created the Stripe test price ${created.id} ($${PLAN_CATALOG.pro.priceMonthly}/month)`);
    return (cachedProPrice = created.id);
  } catch (err) {
    // Two requests raced to create it: the lookup key is unique, use the winner's price.
    const raced = await find();
    if (raced) return (cachedProPrice = raced);
    throw err;
  }
}

/* ---- Customers, Checkout, Portal ----------------------------------- */

async function createCustomer(workspace: schema.Workspace, email: string) {
  const customer = await stripe().customers.create({
    email,
    name: workspace.name,
    metadata: { workspaceId: workspace.id },
  });
  await db.update(schema.workspaces).set({ stripeCustomerId: customer.id }).where(eq(schema.workspaces.id, workspace.id));
  return customer.id;
}

/** Finds or creates the Stripe customer for a workspace and stores its id. */
export async function ensureCustomer(workspace: schema.Workspace, email: string) {
  return workspace.stripeCustomerId ?? createCustomer(workspace, email);
}

/**
 * Runs `fn` with the workspace's customer id. If Stripe no longer knows that
 * customer (deleted, or the key now belongs to another Stripe account) a new
 * customer is created and `fn` runs once more.
 */
async function withCustomer<T>(workspace: schema.Workspace, email: string, fn: (customer: string) => Promise<T>): Promise<T> {
  const customer = await ensureCustomer(workspace, email);
  try {
    return await fn(customer);
  } catch (err) {
    if (!isMissing(err) || !workspace.stripeCustomerId) throw err;
    return fn(await createCustomer(workspace, email));
  }
}

/** Creates a Stripe Checkout session for the Pro subscription and returns its URL. */
export async function createCheckoutSession(workspace: schema.Workspace, email: string) {
  const price = await proPriceId();
  const session = await withCustomer(workspace, email, (customer) =>
    stripe().checkout.sessions.create({
      mode: "subscription",
      customer,
      line_items: [{ price, quantity: 1 }],
      // Stripe replaces {CHECKOUT_SESSION_ID}; the confirm route verifies the
      // payment with Stripe before the plan changes (no webhook needed locally).
      success_url: `${env.appUrl}/api/billing/confirm?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.appUrl}/app/billing?checkout=cancelled`,
      client_reference_id: workspace.id,
      subscription_data: { metadata: { workspaceId: workspace.id } },
      allow_promotion_codes: true,
    }),
  );
  if (!session.url) throw new BillingError("Stripe did not return a checkout URL. Please try again.");
  return session.url;
}

export type CheckoutOutcome = "success" | "pending" | "invalid";

/**
 * Called when Stripe sends the customer back after Checkout. Reads the session
 * from Stripe (never trusts the URL alone), checks that it belongs to this
 * workspace and applies the subscription.
 */
export async function confirmCheckout(workspace: schema.Workspace, sessionId: string): Promise<CheckoutOutcome> {
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe().checkout.sessions.retrieve(sessionId);
  } catch (err) {
    if (isMissing(err)) return "invalid";
    throw err;
  }
  if (session.client_reference_id !== workspace.id || session.mode !== "subscription") return "invalid";
  if (session.status !== "complete" || !session.subscription) return "pending";

  const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
  const subscription = await stripe().subscriptions.retrieve(subId);
  await syncSubscription(subscription, workspace.id);
  return ACTIVE_STATUSES.has(subscription.status) ? "success" : "pending";
}

let cachedPortalConfig: string | null = null;

/**
 * A fresh Stripe account has no Customer Portal settings and refuses to open
 * the portal until some are saved. Rather than sending the operator to the
 * dashboard, create a small configuration through the API once.
 */
async function portalConfiguration(): Promise<string> {
  if (cachedPortalConfig) return cachedPortalConfig;
  const existing = await stripe().billingPortal.configurations.list({ active: true, limit: 100 });
  const mine = existing.data.find((c) => c.metadata?.app === "wisp");
  if (mine) return (cachedPortalConfig = mine.id);
  const created = await stripe().billingPortal.configurations.create({
    business_profile: { headline: "Manage your Wisp subscription" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "address"] },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
    metadata: { app: "wisp" },
  });
  return (cachedPortalConfig = created.id);
}

/** Creates a Customer Portal session (payment method, invoices). */
export async function createPortalSession(workspace: schema.Workspace, email: string) {
  // Back from the portal the subscription may have changed: re-read it first.
  const return_url = `${env.appUrl}/api/billing/refresh`;
  const session = await withCustomer(workspace, email, async (customer) => {
    try {
      return await stripe().billingPortal.sessions.create({ customer, return_url });
    } catch (err) {
      if (isMissing(err)) throw err;
      const noDefault = err instanceof Stripe.errors.StripeInvalidRequestError && /configuration/i.test(err.message);
      if (!noDefault) throw err;
      let configuration: string;
      try {
        configuration = await portalConfiguration();
      } catch (configError) {
        console.error("[billing] could not create a customer portal configuration:", configError);
        throw new BillingError(
          `Stripe's customer portal has no settings yet. Open https://dashboard.stripe.com/${isStripeTestMode() ? "test/" : ""}settings/billing/portal, press Save, then try again.`,
        );
      }
      return stripe().billingPortal.sessions.create({ customer, return_url, configuration });
    }
  });
  return session.url;
}

/* ---- Keeping the workspace in sync with Stripe ---------------------- */

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * Writes the subscription state coming from Stripe into the workspace row.
 * `workspaceId` is passed when the caller already knows (and has verified)
 * which workspace this is; webhooks rely on the subscription metadata.
 */
export async function syncSubscription(subscription: Stripe.Subscription, workspaceId?: string) {
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const target = workspaceId ?? subscription.metadata?.workspaceId;
  const periodEnd = subscription.items.data[0]?.current_period_end;
  const status = subscription.status;
  const active = ACTIVE_STATUSES.has(status);

  const where = target ? eq(schema.workspaces.id, target) : eq(schema.workspaces.stripeCustomerId, customerId);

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

const lastRefresh = new Map<string, number>();
const REFRESH_EVERY_MS = 15_000;

/**
 * Pulls the subscription state from Stripe and returns the up-to-date
 * workspace. Webhooks are the primary channel in production; this keeps a
 * server without a webhook (local testing) correct too: it runs when the
 * billing page is opened and when the customer returns from the portal.
 */
export async function refreshSubscription<W extends schema.Workspace>(workspace: W, { force = false } = {}): Promise<W> {
  if (billingMode() !== "stripe" || !workspace.stripeCustomerId) return workspace;
  const now = Date.now();
  if (!force && now - (lastRefresh.get(workspace.id) ?? 0) < REFRESH_EVERY_MS) return workspace;
  lastRefresh.set(workspace.id, now);

  try {
    let subscription: Stripe.Subscription | null = null;
    if (workspace.stripeSubscriptionId) {
      try {
        subscription = await stripe().subscriptions.retrieve(workspace.stripeSubscriptionId);
      } catch (err) {
        if (!isMissing(err)) throw err;
      }
    }
    if (!subscription || !ACTIVE_STATUSES.has(subscription.status)) {
      // No (active) subscription on record: maybe one was paid for but the
      // browser never made it back from Checkout.
      const list = await stripe().subscriptions.list({ customer: workspace.stripeCustomerId, status: "all", limit: 10 });
      subscription = list.data.find((s) => ACTIVE_STATUSES.has(s.status)) ?? subscription ?? list.data[0] ?? null;
    }

    if (subscription) {
      await syncSubscription(subscription, workspace.id);
    } else if (workspace.stripeSubscriptionId) {
      // The stored subscription no longer exists in Stripe.
      await db
        .update(schema.workspaces)
        .set({ plan: "free", stripeSubscriptionId: null, subscriptionStatus: "canceled", currentPeriodEnd: null, cancelAtPeriodEnd: false })
        .where(eq(schema.workspaces.id, workspace.id));
    } else {
      return workspace;
    }
    const fresh = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.id, workspace.id) });
    return fresh ? { ...workspace, ...fresh } : workspace;
  } catch (err) {
    if (isMissing(err)) return workspace; // customer from another Stripe account: nothing to sync
    console.warn("[billing] could not refresh the subscription from Stripe:", describeStripeError(err));
    return workspace;
  }
}

export type InvoiceRow = {
  id: string;
  number: string | null;
  date: string;
  amount: string;
  status: string;
  url: string | null;
};

/** The most recent invoices of the workspace, for the billing page. */
export async function listInvoices(workspace: schema.Workspace): Promise<InvoiceRow[]> {
  if (billingMode() !== "stripe" || !workspace.stripeCustomerId) return [];
  try {
    const invoices = await stripe().invoices.list({ customer: workspace.stripeCustomerId, limit: 12 });
    return invoices.data.map((inv) => ({
      id: inv.id ?? "",
      number: inv.number ?? null,
      date: new Date(inv.created * 1000).toISOString(),
      amount: new Intl.NumberFormat("en-US", { style: "currency", currency: (inv.currency || "usd").toUpperCase() }).format(
        ((inv.status === "paid" ? inv.amount_paid : inv.amount_due) ?? 0) / 100,
      ),
      status: inv.status ?? "draft",
      url: inv.hosted_invoice_url ?? inv.invoice_pdf ?? null,
    }));
  } catch (err) {
    if (!isMissing(err)) console.warn("[billing] could not list invoices:", describeStripeError(err));
    return [];
  }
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

/**
 * A Pro plan handed out by demo billing (no payment) only lasts while demo
 * billing is switched on. Runs once at startup: after BILLING_DEMO is removed
 * or a Stripe key is added, those workspaces are back on Free and upgrade
 * through Checkout like everyone else.
 */
export async function reconcileDemoPlans(): Promise<number> {
  if (billingMode() === "demo") return 0;
  const reset = await db
    .update(schema.workspaces)
    .set({ plan: "free", subscriptionStatus: null, currentPeriodEnd: null, cancelAtPeriodEnd: false })
    .where(and(eq(schema.workspaces.subscriptionStatus, "demo"), eq(schema.workspaces.plan, "pro")))
    .returning({ id: schema.workspaces.id });
  return reset.length;
}

/* ------------------------------------------------------------------ */
/* Changing plans (the "Adjust plan" dialog)                           */
/* ------------------------------------------------------------------ */

export type PlanChangeResult =
  | { ok: true; kind: "redirect"; url: string }
  | { ok: true; kind: "changed"; plan: PlanId; message: string }
  | { ok: false; error: string };

const NOT_CONNECTED = "Payments aren't connected on this server yet. Add STRIPE_SECRET_KEY to .env and restart to enable upgrades.";

export async function changePlan(workspace: schema.Workspace, email: string, target: PlanId): Promise<PlanChangeResult> {
  const mode = billingMode();
  const current = planFor(workspace);
  const subId = workspace.stripeSubscriptionId;

  const setLocally = (plan: PlanId, status: string | null) =>
    db
      .update(schema.workspaces)
      .set({ plan, subscriptionStatus: status, currentPeriodEnd: null, cancelAtPeriodEnd: false, stripeSubscriptionId: null })
      .where(eq(schema.workspaces.id, workspace.id));

  /* ---- to Pro ---- */
  if (target === "pro") {
    if (current === "pro" && subId && workspace.cancelAtPeriodEnd && mode === "stripe") {
      // A downgrade was scheduled: undo it.
      const sub = await stripe().subscriptions.update(subId, { cancel_at_period_end: false });
      await syncSubscription(sub, workspace.id);
      return { ok: true, kind: "changed", plan: "pro", message: "Your Pro plan will keep renewing." };
    }
    if (current === "pro") return { ok: true, kind: "changed", plan: "pro", message: "You're already on Pro." };
    if (mode === "stripe") return { ok: true, kind: "redirect", url: await createCheckoutSession(workspace, email) };
    if (mode === "demo") {
      await setLocally("pro", "demo");
      return { ok: true, kind: "changed", plan: "pro", message: "Switched to Pro. Demo billing — nothing was charged." };
    }
    return { ok: false, error: NOT_CONNECTED };
  }

  /* ---- to Free ---- */
  if (current === "free") return { ok: true, kind: "changed", plan: "free", message: "You're already on Free." };

  if (!subId || mode !== "stripe") {
    // Pro without a Stripe subscription we can reach (granted by demo billing): nothing to cancel.
    await setLocally("free", null);
    return { ok: true, kind: "changed", plan: "free", message: "Switched to Free." };
  }

  let sub: Stripe.Subscription;
  try {
    sub = await stripe().subscriptions.update(subId, { cancel_at_period_end: true });
  } catch (err) {
    if (!isMissing(err)) throw err;
    await setLocally("free", "canceled");
    return { ok: true, kind: "changed", plan: "free", message: "Switched to Free." };
  }
  await syncSubscription(sub, workspace.id);
  const end = sub.items.data[0]?.current_period_end;
  const when = end ? new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(end * 1000)) : "the end of the billing period";
  return { ok: true, kind: "changed", plan: "pro", message: `Your plan switches to Free on ${when}. Pro stays active until then.` };
}
