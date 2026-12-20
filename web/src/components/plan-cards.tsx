import { BookOpenText, Check, MessageCircleQuestion, UsersRound } from "lucide-react";
import { ChatbotsIcon } from "@/components/chatbot-picture";
import { PLAN_CATALOG, PLAN_ORDER, type Limits, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

const n = (limit: number) => limit.toLocaleString("en-US");

/** What a limit means, in words. `null` is a limit the plan doesn't have. */
const ROWS: { key: keyof Limits; icon: React.ReactNode; text: (limit: number | null) => React.ReactNode }[] = [
  { key: "chatbots", icon: <ChatbotsIcon />, text: (l) => (l === null ? <><b>Any number</b> of chatbots</> : <><b>{n(l)}</b> chatbots</>) },
  { key: "messagesPerMonth", icon: <MessageCircleQuestion strokeWidth={2} />, text: (l) => <><b>{l === null ? "Unlimited" : n(l)}</b> messages a month</> },
  { key: "sources", icon: <BookOpenText strokeWidth={2} />, text: (l) => <><b>{l === null ? "Unlimited" : n(l)}</b> sources, in all chatbots together</> },
  { key: "managers", icon: <UsersRound strokeWidth={2} />, text: (l) => (l === null ? <><b>Any number</b> of managers besides you</> : <><b>{n(l)}</b> managers besides you</>) },
];

/**
 * The two plans as cards next to each other: Free on paper, Pro painted. Used
 * on the Plans page (where `current` marks the person's own plan) and in the
 * landing page's pricing. `actions` go at the foot of each card.
 */
export function PlanCards({ current, note, actions, className }: { current?: PlanId; note?: string; actions?: Record<PlanId, React.ReactNode>; className?: string }) {
  return (
    <div className={cn("grid gap-5 md:grid-cols-2", className)}>
      {PLAN_ORDER.map((id) => {
        const p = PLAN_CATALOG[id];
        const pro = id === "pro";
        const mine = current === id;
        return (
          <section
            key={id}
            aria-label={`${p.name} plan`}
            className={cn(
              "flex min-w-0 flex-col rounded-4xl p-6 shadow-card sm:p-8",
              pro ? "painted wallpaper" : "bg-bg text-fg",
              mine && "ring-4 ring-human",
            )}
          >
            <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
              <h2 className="title text-2xl">{p.name}</h2>
              {mine && (
                <span className="flex items-center gap-1.5 rounded-full bg-human py-1.5 pl-2.5 pr-3.5 text-sm font-[650] leading-none text-human-fg">
                  <Check className="size-4" strokeWidth={3} aria-hidden /> {note ?? "Your plan"}
                </span>
              )}
            </div>
            <p className="mt-4 flex items-baseline gap-2">
              <span className="text-[3.5rem] font-[700] leading-none tracking-[-0.045em]">${p.priceMonthly}</span>
              <span className={cn("text-[17px]", !pro && "text-fg-3")}>a month</span>
            </p>
            <p className={cn("mt-3 text-base", !pro && "text-fg-2")}>{p.tagline}</p>
            <ul className="mb-7 mt-6 space-y-3.5 text-[17px]">
              {ROWS.map((r) => (
                <li key={r.key} className="flex items-center gap-3.5 leading-snug [&_b]:font-[680]">
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5", pro ? "bg-white/18 text-white" : "bg-brand-soft text-brand-text")} aria-hidden>
                    {r.icon}
                  </span>
                  <span>{r.text(p.limits[r.key])}</span>
                </li>
              ))}
            </ul>
            <div className="mt-auto">{actions?.[id]}</div>
          </section>
        );
      })}
    </div>
  );
}
