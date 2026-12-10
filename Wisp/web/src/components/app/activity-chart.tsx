"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type ActivityDay = {
  /** YYYY-MM-DD (UTC). */
  date: string;
  /** Conversations the assistant handled on its own. */
  bot: number;
  /** Conversations that went to a person. */
  human: number;
};

const dayFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const longFmt = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const parse = (d: string) => new Date(`${d}T00:00:00Z`);

/** A round step for about three gridlines: 1, 2, 5, 10, 20, 50… */
function niceStep(max: number) {
  if (max <= 4) return 1;
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
}

const PLOT = "h-44"; // 11rem

/**
 * Conversations per day, stacked: answered by the assistant (iris) under
 * the ones that went to a person (ember). Each day is one hover/focus target
 * with a readout of both numbers; the same figures are one click away as a table.
 */
export function ActivityChart({ days, demoHref }: { days: ActivityDay[]; demoHref: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [active, setActive] = useState<number | null>(null);

  const totals = days.map((d) => d.bot + d.human);
  const max = Math.max(0, ...totals);
  const step = niceStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const empty = max === 0;
  const n = days.length;
  const labelled = new Set([0, 7, 14, 21, n - 1].filter((i) => i >= 0 && i < n));

  const current = active === null ? null : days[active];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-fg-2" aria-label="Legend">
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-[3px] bg-chart-bot" aria-hidden /> Answered by the assistant
          </li>
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-[3px] bg-chart-human" aria-hidden /> Went to a person
          </li>
        </ul>
        {!empty && (
          <div className="flex rounded-full bg-surface-2 p-0.5 text-[13px]" role="group" aria-label="Show as">
            {(["chart", "table"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "h-7 rounded-full px-3 capitalize transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                  view === v ? "bg-surface font-[550] text-fg shadow-soft" : "text-fg-3 hover:text-fg",
                )}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === "table" && !empty ? (
        <div className="mt-5 max-h-[15rem] overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b border-line text-left text-[13px] text-fg-3">
                <th className="px-4 py-2.5 font-[550]">Day</th>
                <th className="px-4 py-2.5 text-right font-[550]">Assistant</th>
                <th className="px-4 py-2.5 text-right font-[550]">Person</th>
                <th className="px-4 py-2.5 text-right font-[550]">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...days].reverse().map((d) => (
                <tr key={d.date} className={cn(d.bot + d.human === 0 && "text-fg-4")}>
                  <td className="px-4 py-2 text-fg-2">{longFmt.format(parse(d.date))}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.bot}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{d.human}</td>
                  <td className="px-4 py-2 text-right font-[550] tabular-nums text-fg">{d.bot + d.human}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex">
            {/* y axis */}
            <div className={cn("relative w-8 shrink-0", PLOT)} aria-hidden>
              {!empty &&
                ticks.map((t) => (
                  <span key={t} className="absolute right-2.5 translate-y-1/2 text-[11px] tabular-nums leading-none text-fg-4" style={{ bottom: `${(t / top) * 100}%` }}>
                    {t}
                  </span>
                ))}
            </div>
            {/* plot */}
            <div className={cn("relative min-w-0 flex-1", PLOT)}>
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / top) * 100}%` }} aria-hidden />
              ))}

              {empty ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <p className="text-[15px] font-[550] text-fg">No customer conversations in the last 30 days</p>
                  <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-fg-3">
                    Chats from the website widget and the API show up here.{" "}
                    <Link href={demoHref} className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
                      Try the widget on the demo page
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div className="absolute inset-0 flex items-end" onPointerLeave={() => setActive(null)}>
                  {days.map((d, i) => {
                    const total = d.bot + d.human;
                    const on = active === i;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        className="group flex h-full min-w-0 flex-1 items-end justify-center focus-visible:outline-none"
                        onPointerEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        onBlur={() => setActive((a) => (a === i ? null : a))}
                        aria-label={`${longFmt.format(parse(d.date))}: ${total} conversation${total === 1 ? "" : "s"}, ${d.human} went to a person`}
                      >
                        {/* the hovered day gets a faint column so the reader sees which one the readout belongs to */}
                        <span
                          className={cn(
                            "pointer-events-none absolute inset-y-0 rounded-md bg-surface-2 transition-opacity",
                            on ? "opacity-100" : "opacity-0",
                            "group-focus-visible:ring-2 group-focus-visible:ring-brand-ring",
                          )}
                          style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%` }}
                          aria-hidden
                        />
                        {total > 0 && (
                          <span
                            className={cn("relative flex w-[58%] max-w-[18px] flex-col-reverse gap-[2px] transition-opacity", active !== null && !on && "opacity-55")}
                            style={{ height: `${(total / top) * 100}%` }}
                            aria-hidden
                          >
                            {d.bot > 0 && <span className={cn("w-full bg-chart-bot", d.human === 0 && "rounded-t-[4px]")} style={{ flexGrow: d.bot, flexBasis: 0 }} />}
                            {d.human > 0 && <span className="w-full rounded-t-[4px] bg-chart-human" style={{ flexGrow: d.human, flexBasis: 0 }} />}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {current && (
                <div
                  className={cn(
                    "pointer-events-none absolute bottom-full z-10 mb-2 w-max min-w-[11rem] rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] shadow-pop",
                    active! < 4 ? "" : active! > n - 5 ? "-translate-x-full" : "-translate-x-1/2",
                  )}
                  style={{ left: `${active! < 4 ? (active! / n) * 100 : active! > n - 5 ? ((active! + 1) / n) * 100 : ((active! + 0.5) / n) * 100}%` }}
                  role="status"
                >
                  <div className="text-xs text-fg-3">{longFmt.format(parse(current.date))}</div>
                  <div className="mt-1.5 space-y-1">
                    <Readout color="bg-chart-bot" value={current.bot} label="answered by the assistant" />
                    <Readout color="bg-chart-human" value={current.human} label="went to a person" />
                  </div>
                </div>
              )}
            </div>
          </div>
          {/* x axis */}
          <div className="relative ml-8 mt-2 h-4" aria-hidden>
            {days.map((d, i) =>
              labelled.has(i) ? (
                <span
                  key={d.date}
                  className={cn(
                    "absolute top-0 whitespace-nowrap text-[11px] leading-none text-fg-4",
                    i === 0 ? "" : i === n - 1 ? "-translate-x-full" : "-translate-x-1/2",
                  )}
                  style={{ left: `${i === 0 ? 0 : i === n - 1 ? 100 : ((i + 0.5) / n) * 100}%` }}
                >
                  {i === n - 1 ? "Today" : dayFmt.format(parse(d.date))}
                </span>
              ) : null,
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Readout({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn("h-0.5 w-3 rounded-full", color)} aria-hidden />
      <span className="font-[650] tabular-nums text-fg">{value}</span>
      <span className="text-fg-3">{label}</span>
    </div>
  );
}
