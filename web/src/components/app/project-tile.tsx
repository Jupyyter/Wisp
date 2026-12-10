import { cn, readableOn } from "@/lib/utils";

/**
 * A project's picture: the one uploaded under Settings → General or, without
 * one, its initial on the assistant's accent colour. The same everywhere the
 * project appears (the menu, the projects page, invites, Usage).
 */
export function ProjectTile({ name, color, image, className }: { name: string; color: string; image?: string | null; className?: string }) {
  const base = "flex size-9 shrink-0 select-none items-center justify-center rounded-[0.7rem] text-[15px] font-[650] leading-none";
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- pictures are small squares served by this app
      <img src={image} alt="" aria-hidden draggable={false} className={cn(base, "object-cover", className)} />
    );
  }
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <span aria-hidden className={cn(base, className)} style={{ background: color, color: readableOn(color) }}>
      {initial}
    </span>
  );
}
