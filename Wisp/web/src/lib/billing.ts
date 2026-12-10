import "server-only";
import Stripe from "stripe";
import { and, count, countDistinct, eq, gte, inArray, ne, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { billingModeFromEnv, env } from "@/lib/env";
import { PLAN_CATALOG, toPlanId, type Limits, type Plan, type PlanId } from "@/lib/plans";

/**
 * Billing belongs to accounts. A person subscribes (Free or Pro) and every
 * project they own draws on that one subscription: its messages, sources and
 * team members count against the owner's limits, whoever on the team did the
 * work. The rows live in `billing_accounts`; no row means Free.
 */

/* ------------------------------------------------------------------ */
/* Billing mode                                                        */
/* ------------------------------------------------------------------ */

/**
 * stripe — STRIPE_SECRET_KEY is set: upgrades go through Stripe Checkout
 *          (with a test-mode key nothing is really charged)
 * demo   — no key and BILLING_DEMO=true: plans switch instantly, no payment
 * off    — no key: the Billing tab explains how to connect Stripe
 */
export type BillingMode = "stripe" | "demo" | "off";

export function billingMode(): BillingMode {
  return billingModeFromEnv();
}

/** True for Stripe test-mode / sandbox keys (nothing is really charged). */
export function isStripeTestMode() {
  return env.stripeSecretKey.includes("_test_");
}

/** Who is paying, as Stripe needs to know them. */
export type Payer = { id: string; email: string; name: string };

/** Where the account popup opens on its Billing tab (after Checkout, after the Stripe portal). */
export function billingReturnPath(extra = "") {
  return `/app?account=billing${extra}`;
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

/** The account's billing row, or the Free defaults when it has none yet. */
export async function getBillingAccount(userId: string): Promise<schema.BillingAccount> {
  const row = await db.query.billingAccounts.findFirst({ where: eq(schema.billingAccounts.userId, userId) });
  return (
    row ?? {
      userId,
      plan: "free",
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      subscriptionStatus: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    }
  );
}

/** Writes billing fields for an account, creating its row on first use. */
async function saveBilling(userId: string, values: Partial<Omit<schema.BillingAccount, "userId" | "createdAt">>) {
  await db
    .insert(schema.billingAccounts)
    .values({ userId, ...values, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.billingAccounts.userId, set: { ...values, updatedAt: new Date() } });
}

export async function planOf(userId: string): Promise<PlanId> {
  const [row] = await db.select({ plan: schema.billingAccounts.plan }).from(schema.billingAccounts).where(eq(schema.billingAccounts.userId, userId));
  return toPlanId(row?.plan);
}

/** The owner of a project (whose plan the project uses). */
export async function ownerOf(workspaceId: string): Promise<string | null> {
  const [row] = await db
    .select({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.workspaceId, workspaceId), eq(schema.memberships.role, "owner")))
    .limit(1);
  return row?.userId ?? null;
}

/** The owner of a project, with the name to show ("Ana's Free plan"). */
export async function projectBilling(workspaceId: string) {
  const [row] = await db
    .select({ userId: schema.user.id, name: schema.user.name, plan: schema.billingAccounts.plan })
    .from(schema.memberships)
    .innerJoin(schema.user, eq(schema.user.id, schema.memberships.userId))
    .leftJoin(schema.billingAccounts, eq(schema.billingAccounts.userId, schema.user.id))
    .where(and(eq(schema.memberships.workspaceId, workspaceId), eq(schema.memberships.role, "owner")))
    .limit(1);
  return row ? { ownerId: row.userId, ownerName: row.name, plan: toPlanId(row.plan) } : null;
}

/* ------------------------------------------------------------------ */
/* Usage + quotas                                                      */
/* ------------------------------------------------------------------ */

export type Usage = Record<keyof Limits, number>;

async function ownedProjectIds(userId: string) {
  const rows = await db
    .select({ id: schema.memberships.workspaceId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.userId, userId), eq(schema.memberships.role, "owner")));
  return rows.map((r) => r.id);
}

const thisMonth = dsql`date_trunc('month', now())`;

/** Everything the account's projects use right now, added up. */
export async function accountUsage(userId: string): Promise<Usage> {
  const ids = await ownedProjectIds(userId);
  if (ids.length === 0) return { projects: 0, sources: 0, messagesPerMonth: 0, teamMembers: 0 };
  const [[sources], [messages], [members]] = await Promise.all([
    db.select({ n: count() }).from(schema.sources).where(inArray(schema.sources.workspaceId, ids)),
    db
      .select({ n: count() })
      .from(schema.messages)
      .innerJoin(schema.conversations, eq(schema.conversations.id, schema.messages.conversationId))
      .where(and(inArray(schema.conversations.workspaceId, ids), eq(schema.messages.role, "user"), gte(schema.messages.createdAt, thisMonth))),
    db
      .select({ n: countDistinct(schema.memberships.userId) })
      .from(schema.memberships)
      .where(and(inArray(schema.memberships.workspaceId, ids), ne(schema.memberships.userId, userId))),
  ]);
  return { projects: ids.length, sources: Number(sources.n), messagesPerMonth: Number(messages.n), teamMembers: Number(members.n) };
}

export type ProjectUsage = { id: string; slug: string; name: string; accentColor: string; messages: number; sources: number; members: number };

/** The same figures per owned project, busiest first (for the Usage tab). */
export async function usageByProject(userId: string): Promise<ProjectUsage[]> {
  const rows = await db.execute<{ id: string; slug: string; name: string; accent: string | null; messages: number; sources: number; members: number }>(dsql`
    select w.id, w.slug, w.name, b.accent_color as accent,
      (select count(*)::int from ${schema.messages} m join ${schema.conversations} c on c.id = m.conversation_id
         where c.workspace_id = w.id and m.role = 'user' and m.created_at >= ${thisMonth}) as messages,
      (select count(*)::int from ${schema.sources} s where s.workspace_id = w.id) as sources,
      (select count(*)::int from ${schema.memberships} o where o.workspace_id = w.id and o.user_id <> ${userId}) as members
    from ${schema.workspaces} w
    join ${schema.memberships} mm on mm.workspace_id = w.id and mm.user_id = ${userId} and mm.role = 'owner'
    left join ${schema.bots} b on b.workspace_id = w.id
    order by messages desc, w.created_at`);
  return rows.rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    accentColor: r.accent ?? "#6d5dfc",
    messages: Number(r.messages),
    sources: Number(r.sources),
    members: Number(r.members),
  }));
}

const fmt = (v: number) => v.toLocaleString("en-US");

/**
 * How a limit message names the plan. The owner reads "Your Free plan … your
 * projects"; anyone else in the project reads "The owner's Free plan … their
 * projects", since only the owner can change it.
 */
function whosePlan(plan: Plan, ownerId: string, viewerId?: string | null) {
  const mine = Boolean(viewerId) && viewerId === ownerId;
  return { mine, plan: mine ? `Your ${plan.name} plan` : `The owner's ${plan.name} plan`, projects: mine ? "your projects" : "their projects" };
}

/** Null when the project's owner has room for another source, else why not (worded for `viewerId`). */
export async function checkSourceQuota(workspaceId: string, viewerId?: string | null) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return null;
  const plan = PLAN_CATALOG[await planOf(owner)];
  const { sources } = await accountUsage(owner);
  if (sources >= plan.limits.sources) {
    const w = whosePlan(plan, owner, viewerId);
    return `${w.plan} allows ${fmt(plan.limits.sources)} sources across ${w.projects}, and they are all used. ${w.mine ? "Remove some, or upgrade under Your account → Billing." : "Remove some, or ask the owner to upgrade."}`;
  }
  return null;
}

/** Null when the project's owner still has messages left this month, else why not (worded for `viewerId`). */
export async function checkMessageQuota(workspaceId: string, viewerId?: string | null) {
  const owner = await ownerOf(workspaceId);
  if (!owner) return null;
  const plan = PLAN_CATALOG[await planOf(owner)];
  const { messagesPerMonth } = await accountUsage(owner);
  if (messagesPerMonth >= plan.limits.messagesPerMonth) {
    const w = whosePlan(plan, owner, viewerId);
    return `${w.plan} reached its limit of ${fmt(plan.limits.messagesPerMonth)} messages this month. ${w.mine ? "Upgrade under Your account → Billing, or wait for the 1st." : "The owner can upgrade, or wait for the 1st."}`;
  }
  return null;
}

/** Null when the account may own one more project, else why not. */
export async function checkProjectQuota(userId: string, whose: "you" | string = "you") {
  const plan = PLAN_CATALOG[await planOf(userId)];
  const owned = (await ownedProjectIds(userId)).length;
  if (owned >= plan.limits.projects) {
    return whose === "you"
      ? `Your ${plan.name} plan allows ${plan.limits.projects} projects and you already own ${owned}. Upgrade (Your account → Billing) or delete one you no longer need.`
      : `${whose}'s ${plan.name} plan allows ${plan.limits.projects} projects and they already own ${owned}.`;
  }
  return null;
}

/**
 * Null when one more person may join the owner's projects, else why not
 * (worded for `viewer`). Someone who is already in another of the owner's
 * projects (`joining`) takes no new place. Pass `tx` to count inside a
 * transaction.
 */
export async function checkSeatQuota(
  ownerId: string,
  { joining, viewer, tx = db }: { joining?: string; viewer?: string | null; tx?: Pick<typeof db, "select" | "selectDistinct"> } = {},
) {
  const plan = PLAN_CATALOG[await planOf(ownerId)];
  const owned = await tx
    .select({ id: schema.memberships.workspaceId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.userId, ownerId), eq(schema.memberships.role, "owner")));
  const ids = owned.map((r) => r.id);
  if (ids.length === 0) return null;
  const people = await tx
    .selectDistinct({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .where(and(inArray(schema.memberships.workspaceId, ids), ne(schema.memberships.userId, ownerId)));
  if (joining && people.some((p) => p.userId === joining)) return null;
  if (people.length >= plan.limits.teamMembers) {
    const w = whosePlan(plan, ownerId, viewer);
    return `${w.plan} allows ${plan.limits.teamMembers} team members across ${w.projects}, and all places are taken. ${w.mine ? "Upgrade under Your account → Billing to invite more people." : "The owner can upgrade to make room."}`;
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

async function createCustomer(payer: Payer) {
  const customer = await stripe().customers.create({
    email: payer.email,
    name: payer.name,
    metadata: { userId: payer.id },
  });
  await saveBilling(payer.id, { stripeCustomerId: customer.id });
  return customer.id;
}

/**
 * Runs `fn` with the account's Stripe customer, created on first use. If
 * Stripe no longer knows that customer (deleted, or the key now belongs to
 * another Stripe account) a new one is created and `fn` runs once more.
 */
async function withCustomer<T>(payer: Payer, fn: (customer: string) => Promise<T>): Promise<T> {
  const account = await getBillingAccount(payer.id);
  const customer = account.stripeCustomerId ?? (await createCustomer(payer));
  try {
    return await fn(customer);
  } catch (err) {
    if (!isMissing(err) || !account.stripeCustomerId) throw err;
    return fn(await createCustomer(payer));
  }
}

/** Creates a Stripe Checkout session for the Pro subscription and returns its URL. */
export async function createCheckoutSession(payer: Payer) {
  const price = await proPriceId();
  const session = await withCustomer(payer, (customer) =>
    stripe().checkout.sessions.create({
      mode: "subscription",
      customer,
      line_items: [{ price, quantity: 1 }],
      // Stripe replaces {CHECKOUT_SESSION_ID}; the confirm route verifies the
      // payment with Stripe before the plan changes (no webhook needed locally).
      success_url: `${env.appUrl}/api/billing/confirm?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.appUrl}${billingReturnPath("&checkout=cancelled")}`,
      client_reference_id: payer.id,
      subscription_data: { metadata: { userId: payer.id } },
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
 * account and applies the subscription.
 */
export async function confirmCheckout(userId: string, sessionId: string): Promise<CheckoutOutcome> {
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe().checkout.sessions.retrieve(sessionId);
  } catch (err) {
    if (isMissing(err)) return "invalid";
    throw err;
  }
  if (session.client_reference_id !== userId || session.mode !== "subscription") return "invalid";
  if (session.status !== "complete" || !session.subscription) return "pending";

  const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
  const subscription = await stripe().subscriptions.retrieve(subId);
  await syncSubscription(subscription, userId);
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
export async function createPortalSession(payer: Payer) {
  // Back from the portal the subscription may have changed: re-read it first.
  const return_url = `${env.appUrl}/api/billing/refresh`;
  const session = await withCustomer(payer, async (customer) => {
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

/* ---- Keeping accounts in sync with Stripe -------------------------- */

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * Writes the subscription state coming from Stripe into the account's row.
 * `userId` is passed when the caller already knows (and has verified) whose
 * subscription this is; webhooks rely on the subscription metadata, then on
 * the Stripe customer id.
 */
export async function syncSubscription(subscription: Stripe.Subscription, userId?: string) {
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const periodEnd = subscription.items.data[0]?.current_period_end;
  const status = subscription.status;
  const active = ACTIVE_STATUSES.has(status);
  const values = {
    plan: active ? "pro" : "free",
    stripeCustomerId: customerId,
    stripeSubscriptionId: active ? subscription.id : null,
    subscriptionStatus: status,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    cancelAtPeriodEnd: active ? Boolean(subscription.cancel_at_period_end) : false,
  };

  const target = userId ?? subscription.metadata?.userId;
  if (target) {
    await saveBilling(target, values);
    return;
  }
  await db.update(schema.billingAccounts).set({ ...values, updatedAt: new Date() }).where(eq(schema.billingAccounts.stripeCustomerId, customerId));
}

const lastRefresh = new Map<string, number>();
const REFRESH_EVERY_MS = 15_000;

/**
 * Pulls the subscription state from Stripe and returns the up-to-date row.
 * Webhooks are the primary channel in production; this keeps a server
 * without a webhook (local testing) correct too: it runs when the Billing tab
 * is opened and when the customer returns from the portal.
 */
export async function refreshSubscription(account: schema.BillingAccount, { force = false } = {}): Promise<schema.BillingAccount> {
  if (billingMode() !== "stripe" || !account.stripeCustomerId) return account;
  const now = Date.now();
  if (!force && now - (lastRefresh.get(account.userId) ?? 0) < REFRESH_EVERY_MS) return account;
  lastRefresh.set(account.userId, now);

  try {
    let subscription: Stripe.Subscription | null = null;
    if (account.stripeSubscriptionId) {
      try {
        subscription = await stripe().subscriptions.retrieve(account.stripeSubscriptionId);
      } catch (err) {
        if (!isMissing(err)) throw err;
      }
    }
    if (!subscription || !ACTIVE_STATUSES.has(subscription.status)) {
      // No (active) subscription on record: maybe one was paid for but the
      // browser never made it back from Checkout.
      const list = await stripe().subscriptions.list({ customer: account.stripeCustomerId, status: "all", limit: 10 });
      subscription = list.data.find((s) => ACTIVE_STATUSES.has(s.status)) ?? subscription ?? list.data[0] ?? null;
    }

    if (subscription) {
      await syncSubscription(subscription, account.userId);
    } else if (account.stripeSubscriptionId) {
      // The stored subscription no longer exists in Stripe.
      await saveBilling(account.userId, { plan: "free", stripeSubscriptionId: null, subscriptionStatus: "canceled", currentPeriodEnd: null, cancelAtPeriodEnd: false });
    } else {
      return account;
    }
    return getBillingAccount(account.userId);
  } catch (err) {
    if (isMissing(err)) return account; // customer from another Stripe account: nothing to sync
    console.warn("[billing] could not refresh the subscription from Stripe:", describeStripeError(err));
    return account;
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

/** The most recent invoices of the account, for the Billing tab. */
export async function listInvoices(account: schema.BillingAccount): Promise<InvoiceRow[]> {
  if (billingMode() !== "stripe" || !account.stripeCustomerId) return [];
  try {
    const invoices = await stripe().invoices.list({ customer: account.stripeCustomerId, limit: 12 });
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
      await syncSubscription(await stripe().subscriptions.retrieve(subId), session.client_reference_id ?? undefined);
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
        await db
          .update(schema.billingAccounts)
          .set({ subscriptionStatus: "past_due", updatedAt: new Date() })
          .where(eq(schema.billingAccounts.stripeCustomerId, customerId));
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
 * or a Stripe key is added, those accounts are back on Free and upgrade
 * through Checkout like everyone else.
 */
export async function reconcileDemoPlans(): Promise<number> {
  if (billingMode() === "demo") return 0;
  const reset = await db
    .update(schema.billingAccounts)
    .set({ plan: "free", subscriptionStatus: null, currentPeriodEnd: null, cancelAtPeriodEnd: false, updatedAt: new Date() })
    .where(and(eq(schema.billingAccounts.subscriptionStatus, "demo"), eq(schema.billingAccounts.plan, "pro")))
    .returning({ id: schema.billingAccounts.userId });
  return reset.length;
}

/* ------------------------------------------------------------------ */
/* Changing plans (Your account → Billing)                             */
/* ------------------------------------------------------------------ */

export type PlanChangeResult =
  | { ok: true; kind: "redirect"; url: string }
  | { ok: true; kind: "changed"; plan: PlanId; message: string }
  | { ok: false; error: string };

const NOT_CONNECTED = "Payments aren't connected on this server yet. Add STRIPE_SECRET_KEY to .env and restart to enable upgrades.";

export async function changePlan(payer: Payer, target: PlanId): Promise<PlanChangeResult> {
  const mode = billingMode();
  const account = await getBillingAccount(payer.id);
  const current = toPlanId(account.plan);
  const subId = account.stripeSubscriptionId;

  const setLocally = (plan: PlanId, status: string | null) =>
    saveBilling(payer.id, { plan, subscriptionStatus: status, currentPeriodEnd: null, cancelAtPeriodEnd: false, stripeSubscriptionId: null });

  /* ---- to Pro ---- */
  if (target === "pro") {
    if (current === "pro" && subId && account.cancelAtPeriodEnd && mode === "stripe") {
      // A downgrade was scheduled: undo it.
      const sub = await stripe().subscriptions.update(subId, { cancel_at_period_end: false });
      await syncSubscription(sub, payer.id);
      return { ok: true, kind: "changed", plan: "pro", message: "Your Pro plan will keep renewing." };
    }
    if (current === "pro") return { ok: true, kind: "changed", plan: "pro", message: "You're already on Pro." };
    if (mode === "stripe") return { ok: true, kind: "redirect", url: await createCheckoutSession(payer) };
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
  await syncSubscription(sub, payer.id);
  const end = sub.items.data[0]?.current_period_end;
  const when = end ? new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(end * 1000)) : "the end of the billing period";
  return { ok: true, kind: "changed", plan: "pro", message: `Your plan switches to Free on ${when}. Pro stays active until then.` };
}
