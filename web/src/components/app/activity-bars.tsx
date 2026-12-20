"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const dayFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const chats = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "chat" : "chats"}`;

/**
 * Chats per day as thin columns on one baseline, in white on a chatbot's card.
 * `max` is the busiest day of every chart on the page, so their heights can be
 * compared with each other. Pointing at a day shows its count.
 */
export function ActivityBars({ days, max, className }: { days: { date: string; n: number }[]; max: number; className?: string }) {
  const [at, setAt] = useState<number | null>(null);
  const total = days.reduce((sum, d) => sum + d.n, 0);
  const label = (i: number) => dayFmt.format(new Date(`${days[i].date}T00:00:00Z`));
  return (
    <div
      role="img"
      aria-label={`${chats(total)} in the last ${days.length} days`}
      className={cn("relative flex h-16 items-stretch border-b-2 border-white/45", className)}
      onPointerLeave={() => setAt(null)}
    >
      {days.map((d, i) => (
        <div key={d.date} className="flex flex-1 items-end justify-center px-px" onPointerEnter={() => setAt(i)}>
          {d.n > 0 && (
            <div className={cn("w-full max-w-6 rounded-t-[3px] transition-colors", at === i ? "bg-human" : "bg-white")} style={{ height: `${Math.max(7, (d.n / max) * 100)}%` }} />
          )}
        </div>
      ))}
      {at !== null && (
        <div
          className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-bg px-3 py-1.5 text-sm text-fg shadow-pop"
          style={{ left: `${Math.min(80, Math.max(20, ((at + 0.5) / days.length) * 100))}%` }}
        >
          <span className="font-[650]">{chats(days[at].n)}</span> on {label(at)}
        </div>
      )}
    </div>
  );
}
