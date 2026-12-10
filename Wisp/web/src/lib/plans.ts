/**
 * Plan catalogue shared by the landing page, the account popup (Billing and
 * Usage) and the quota checks. No server-only imports here so client
 * components can use it too.
 *
 * A plan belongs to an account. Its limits are for everything the account
 * owns together: three projects share one allowance of messages and sources.
 * A project somebody else owns counts against that person's plan.
 */
export type PlanId = "free" | "pro";

export type Limits = {
  /** Projects the account can own. */
  projects: number;
  /** Sources across all of those projects. */
  sources: number;
  /** Questions visitors (and the playground) can ask per calendar month, across all projects. */
  messagesPerMonth: number;
  /** Other people in the account's projects, each counted once however many projects they are in. */
  teamMembers: number;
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
  pro: { projects: 10, sources: 500, messagesPerMonth: 10_000, teamMembers: 25 },
};

const n = (v: number) => v.toLocaleString("en-US");

function limitFeatures(l: Limits) {
  return [
    `${n(l.projects)} projects`,
    `${n(l.sources)} sources`,
    `${n(l.messagesPerMonth)} messages / month`,
    `${n(l.teamMembers)} team members`,
  ];
}

export const PLAN_CATALOG: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For trying Wisp on a real site.",
    priceMonthly: 0,
    limits: LIMITS.free,
    features: [...limitFeatures(LIMITS.free), "Widget, playground and inbox"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For teams that put the assistant in front of customers.",
    priceMonthly: 29,
    limits: LIMITS.pro,
    features: [...limitFeatures(LIMITS.pro), "REST API and priority support"],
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
