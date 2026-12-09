import { cn } from "@/lib/utils";

type Tone = "brand" | "human" | "neutral" | "ok" | "frame";

const ring: Record<Tone, string> = {
  brand: "border-brand text-brand-text",
  human: "border-human text-human-text",
  neutral: "border-line-strong text-fg-3",
  ok: "border-ok text-ok-text",
  frame: "border-frame-accent text-frame-accent",
};
const solid: Record<Tone, string> = {
  brand: "border-brand bg-brand text-brand-fg",
  human: "border-human bg-human text-human-fg",
  neutral: "border-fg-4 bg-fg-4 text-surface",
  ok: "border-ok bg-ok text-white",
  frame: "border-frame-accent bg-frame-accent text-frame",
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
        "inline-grid size-[1.375rem] shrink-0 place-items-center rounded-full border-[1.5px] text-[11px] font-[650] leading-none tabular-nums",
        filled ? solid[tone] : ring[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
