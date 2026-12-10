import { cn, readableOn } from "@/lib/utils";

/**
 * A project's badge: its initial on the assistant's accent colour, so a
 * project looks the same in the switcher, on the projects page and in the
 * widget its customers see.
 */
export function ProjectTile({ name, color, className }: { name: string; color: string; className?: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <span
      aria-hidden
      className={cn("flex size-9 shrink-0 select-none items-center justify-center rounded-[0.7rem] text-[15px] font-[650] leading-none", className)}
      style={{ background: color, color: readableOn(color) }}
    >
      {initial}
    </span>
  );
}
