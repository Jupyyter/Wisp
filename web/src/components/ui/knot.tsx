import { cn } from "@/lib/utils";

type Tone = "brand" | "human" | "neutral";

const ring: Record<Tone, string> = {
  brand: "border-brand text-brand-text",
  human: "border-human text-human-text",
  neutral: "border-field text-fg-2",
};
const solid: Record<Tone, string> = {
  brand: "border-brand bg-brand text-brand-fg",
  human: "border-human bg-human text-human-fg",
  neutral: "border-fg-4 bg-fg-4 text-surface",
};

/**
 * A knot on the thread: a small ring, optionally holding a number or an icon.
 * Rings mark things that are linked (a citation and its passage, a step in a
 * sequence); a filled knot is the one that is active or done.
 */
export function Knot({
  children,
  tone = "brand",
  filled = false,
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone; filled?: boolean }) {
  return (
    <span
      className={cn(
        "inline-grid size-[1.375rem] shrink-0 place-items-center rounded-full border-2 text-[11px] font-[700] leading-none tabular-nums",
        filled ? solid[tone] : ring[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
