"use client";

import { useSyncExternalStore } from "react";
import { formatDate, formatDay, timeAgo, timeShort } from "@/lib/utils";

const noop = () => () => {};

/**
 * A timestamp shown in the reader's own time zone.
 *
 * The server does not know the browser's time zone, so the first render (on
 * the server and while hydrating) formats in UTC, which is the same text on
 * both sides. Right after hydration it switches to local time. Formatting a
 * date directly inside a client component would render differently on the
 * two sides and make React throw the server-rendered page away.
 */
export function LocalTime({ value, mode = "date", className }: { value: string | Date; mode?: "date" | "day" | "ago" | "short"; className?: string }) {
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const iso = typeof value === "string" ? value : value.toISOString();
  const zone = hydrated ? undefined : "UTC";
  return (
    // "ago" also depends on the current second, which may tick between the two renders.
    <time dateTime={iso} className={className} title={hydrated ? new Date(iso).toLocaleString() : undefined} suppressHydrationWarning>
      {mode === "ago" ? timeAgo(iso, zone) : mode === "short" ? timeShort(iso, zone) : mode === "day" ? formatDay(iso, zone) : formatDate(iso, zone)}
    </time>
  );
}
