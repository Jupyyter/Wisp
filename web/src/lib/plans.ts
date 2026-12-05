/**
 * Plan catalogue shared by the landing page, the billing page and the quota
 * checks. No server-only imports here so client components can use it too.
 */
export type PlanId = "free" | "pro";

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthly: number;
  /** Maximum number of sources (Infinity = unlimited). */
  sources: number;
  messagesPerMonth: number;
  features: string[];
};

export const PLAN_CATALOG: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For trying Wisp on a real site.",
    priceMonthly: 0,
    sources: 10,
    messagesPerMonth: 500,
    features: ["1 workspace · 1 bot", "10 sources", "500 messages / month", "Website widget + playground", "Human handoff inbox"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "For teams that put the bot in front of customers.",
    priceMonthly: 29,
    sources: Number.POSITIVE_INFINITY,
    messagesPerMonth: 10_000,
    features: ["Everything in Free", "Unlimited sources", "10,000 messages / month", "REST API + API keys", "Priority support"],
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "pro"];

export function toPlanId(value: string | null | undefined): PlanId {
  return value === "pro" ? "pro" : "free";
}

export function priceLabel(plan: Plan) {
  return plan.priceMonthly === 0 ? "$0" : `$${plan.priceMonthly} / month`;
}
