import { cn } from "@/lib/utils";

/**
 * The mark: a "w" drawn as one thread that ends in a knot. The same line and
 * ring tie answers to their sources everywhere else in the product.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.2 7.6c.9 4.6 2 9.2 3.9 9.2 2.2 0 3-7.2 4.8-7.2s2.6 7.2 4.8 7.2c1.8 0 2.6-4 3.2-7.9" />
      <circle cx="20.3" cy="6.4" r="2.3" />
    </svg>
  );
}

/**
 * Mark + wordmark.
 *   tone="frame"  on the night frame (rail, public header, footer)
 *   tone="stage"  on a light or dark page surface
 */
export function Logo({ className, tone = "stage" }: { className?: string; tone?: "frame" | "stage" }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[1.3125rem] leading-none tracking-[-0.02em]", tone === "frame" ? "text-frame-fg" : "text-fg", className)}>
      <Mark className={cn("size-7", tone === "frame" ? "text-brand-300" : "text-brand dark:text-brand-300")} />
      <span className="font-[450]">wisp</span>
    </span>
  );
}
