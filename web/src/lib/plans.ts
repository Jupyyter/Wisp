/**
 * Plan catalogue shared by the landing page, the Plans page, the account
 * popup (Billing and Usage) and the limit checks. No server-only imports here
 * so client components can use it too.
 *
 * A plan belongs to an account. Its limits are for everything the account
 * owns together: three projects share one allowance of messages and sources.
 * A project somebody else owns counts against that person's plan.
 */
export type PlanId = "free" | "pro";

/** A limit, or `null` when the plan has none. */
export type Limit = number | null;

export type Limits = {
  /** Projects the account can own. */
  projects: Limit;
  /** Sources across all of those projects. */
  sources: Limit;
  /** Questions visitors (and the playground) can ask per calendar month, across all projects. */
  messagesPerMonth: Limit;
  /** Other people in the account's projects, each counted once however many projects they are in. */
  teamMembers: Limit;
};

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthly: number;
  limits: Limits;
  features: string[];
};

const LIMITS: Record<PlanId, Limits> = {
  free: { projects: 2, sources: 25, messagesPerMonth: 500, teamMembers: 2 },
  // Pro puts no cap on how many projects someone runs or how many people help.
  pro: { projects: null, sources: 500, messagesPerMonth: 10_000, teamMembers: null },
};

const n = (v: number) => v.toLocaleString("en-US");

/** True when `used` has reached the limit (never, for a limit the plan doesn't have). */
export function atLimit(used: number, limit: Limit) {
  return limit !== null && used >= limit;
}

function limitFeatures(l: Limits) {
  return [
    l.projects === null ? "Unlimited projects" : `${n(l.projects)} projects`,
    `${n(l.sources ?? 0)} sources`,
    `${n(l.messagesPerMonth ?? 0)} messages a month`,
    l.teamMembers === null ? "Unlimited team members" : `${n(l.teamMembers)} team members`,
  ];
}

export const PLAN_CATALOG: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For trying Wisp on a real site.",
    priceMonthly: 0,
    limits: LIMITS.free,
    features: [...limitFeatures(LIMITS.free), "Widget, playground, inbox and API"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For teams that put the assistant in front of customers.",
    priceMonthly: 29,
    limits: LIMITS.pro,
    features: [...limitFeatures(LIMITS.pro), "Widget, playground, inbox and API"],
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "pro"];

/** The usage meters, in the order the Usage tab shows them. */
export const LIMIT_INFO: { key: keyof Limits; label: string; hint: string }[] = [
  { key: "messagesPerMonth", label: "Messages this month", hint: "Questions asked in all your projects, playground included. Resets on the 1st." },
  { key: "sources", label: "Sources", hint: "Documents, pages and texts in the knowledge bases of your projects." },
  { key: "projects", label: "Projects", hint: "Projects you own. Projects you were invited to count for their owner." },
  { key: "teamMembers", label: "Team members", hint: "People in your projects besides you, each counted once." },
];

export function toPlanId(value: string | null | undefined): PlanId {
  return value === "pro" ? "pro" : "free";
}

export function priceLabel(plan: Plan) {
  return plan.priceMonthly === 0 ? "$0" : `$${plan.priceMonthly} / month`;
}
