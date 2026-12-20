/**
 * Plan catalogue shared by the landing page, the Plans page, the account
 * popup (Billing and Usage) and the limit checks. No server-only imports here
 * so client components can use it too.
 *
 * A plan belongs to an account. Its limits are for everything the account
 * owns together: three chatbots share one allowance of messages and sources.
 * A chatbot somebody else owns counts against that person's plan.
 */
export type PlanId = "free" | "pro";

/** A limit, or `null` when the plan has none. */
export type Limit = number | null;

export type Limits = {
  /** Chatbots the account can own. */
  chatbots: Limit;
  /** Sources across all of those chatbots. */
  sources: Limit;
  /** Questions visitors (and the playground) can ask per calendar month, across all chatbots. */
  messagesPerMonth: Limit;
  /** Other people who help manage the account's chatbots, each counted once however many they manage. */
  managers: Limit;
};

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthly: number;
  limits: Limits;
};

const LIMITS: Record<PlanId, Limits> = {
  free: { chatbots: 2, sources: 25, messagesPerMonth: 500, managers: 2 },
  // Pro puts no cap on how many chatbots someone runs or how many people help.
  pro: { chatbots: null, sources: 500, messagesPerMonth: 10_000, managers: null },
};

/** True when `used` has reached the limit (never, for a limit the plan doesn't have). */
export function atLimit(used: number, limit: Limit) {
  return limit !== null && used >= limit;
}

export const PLAN_CATALOG: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For trying Wisp on a real site.",
    priceMonthly: 0,
    limits: LIMITS.free,
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For teams with chatbots in front of customers.",
    priceMonthly: 29,
    limits: LIMITS.pro,
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "pro"];

/** The usage meters, in the order the Usage tab shows them. */
export const LIMIT_INFO: { key: keyof Limits; label: string; hint: string }[] = [
  { key: "messagesPerMonth", label: "Messages this month", hint: "Questions your chatbots were asked, playground included. Resets on the 1st." },
  { key: "sources", label: "Sources", hint: "Documents, pages and texts in your chatbots' knowledge bases." },
  { key: "chatbots", label: "Chatbots", hint: "The ones you own. Chatbots you were invited to count for their owner." },
  { key: "managers", label: "Managers", hint: "People who manage your chatbots with you, each counted once." },
];

export function toPlanId(value: string | null | undefined): PlanId {
  return value === "pro" ? "pro" : "free";
}
