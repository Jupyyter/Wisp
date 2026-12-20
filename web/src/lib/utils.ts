import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "Dec 9, 12:45 PM". Pass a time zone to get the same text on the server and in the browser (see <LocalTime>). */
export function formatDate(d: Date | string, timeZone?: string) {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

/** "Dec 9" — a day without the time. */
export function formatDay(d: Date | string, timeZone?: string) {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone }).format(date);
}

export function timeAgo(d: Date | string, timeZone?: string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return formatDate(date, timeZone);
}

/** "12m", "3h", "2d", then "Dec 8": how long ago, short enough for the corner of a list row. */
export function timeShort(d: Date | string, timeZone?: string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return "now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d`;
  return formatDay(date, timeZone);
}

export { readableOn } from "./readable-on";
export { citedNumbers, quoted, renderMarkdownLite } from "./markdown-lite";
