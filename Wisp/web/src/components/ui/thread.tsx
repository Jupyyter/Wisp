"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Shape = { d: string; width: number; height: number };

/** An end is hidden when its scrolling container (marked data-thread-clip) has scrolled it out of view. */
function inView(el: HTMLElement) {
  const clip = el.closest<HTMLElement>("[data-thread-clip]");
  if (!clip) return true;
  const c = clip.getBoundingClientRect();
  const e = el.getBoundingClientRect();
  const y = e.top + e.height / 2;
  return y >= c.top + 4 && y <= c.bottom - 4;
}

/**
 * Draws the thread between two elements: a thin line from the centre of
 * `from` to the centre of `to` (CSS selectors, looked up inside the parent).
 *
 * Render it as a child of a `relative` wrapper that contains both ends, and
 * give the ends a solid background and a higher z-index so the line appears
 * to stop at their edge. It re-measures when the wrapper changes size or
 * anything inside it scrolls.
 *
 *   route="curve"   a soft S between the two ends (they sit side by side or stacked)
 *   route="gutter"  leaves `from` sideways, turns in the gap after its
 *                   data-thread-clip container and arrives at `to` sideways,
 *                   so the line never crosses the content in between
 */
export function ThreadLink({
  from,
  to,
  route = "curve",
  lane = 0,
  delay = 0,
  animate = false,
  className,
}: {
  from: string;
  to: string;
  route?: "curve" | "gutter";
  /** Shifts a gutter route sideways so several threads do not overlap. */
  lane?: number;
  /** Seconds to wait before drawing (only with `animate`). */
  delay?: number;
  animate?: boolean;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [shape, setShape] = useState<Shape | null>(null);

  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;

    let frame = 0;
    const measure = () => {
      const a = box.querySelector<HTMLElement>(from);
      const b = box.querySelector<HTMLElement>(to);
      if (!a || !b || !inView(a) || !inView(b)) return setShape(null);
      const r = box.getBoundingClientRect();
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const x1 = ra.left + ra.width / 2 - r.left;
      const y1 = ra.top + ra.height / 2 - r.top;
      const x2 = rb.left + rb.width / 2 - r.left;
      const y2 = rb.top + rb.height / 2 - r.top;

      let d: string;
      if (route === "gutter") {
        const clip = a.closest<HTMLElement>("[data-thread-clip]") ?? a;
        const edge = clip.getBoundingClientRect().right - r.left;
        const gx = (edge + (rb.left - r.left)) / 2 + lane * 7;
        const dy = y2 - y1;
        const bend = Math.min(12, Math.abs(dy) / 2);
        const s = Math.sign(dy);
        d =
          bend < 1
            ? `M${x1} ${y1}H${x2}`
            : `M${x1} ${y1}H${gx - bend}Q${gx} ${y1} ${gx} ${y1 + s * bend}V${y2 - s * bend}Q${gx} ${y2} ${gx + bend} ${y2}H${x2}`;
      } else {
        // Leave sideways when the ends are side by side, downwards when they are stacked.
        const sideways = Math.abs(x2 - x1) > Math.abs(y2 - y1) * 0.55;
        d = sideways
          ? `M${x1} ${y1}C${x1 + (x2 - x1) * 0.5} ${y1} ${x2 - (x2 - x1) * 0.5} ${y2} ${x2} ${y2}`
          : `M${x1} ${y1}C${x1} ${y1 + (y2 - y1) * 0.5} ${x2} ${y2 - (y2 - y1) * 0.5} ${x2} ${y2}`;
      }
      setShape((prev) => (prev && prev.d === d && prev.width === r.width && prev.height === r.height ? prev : { d, width: r.width, height: r.height }));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    window.addEventListener("resize", schedule);
    box.addEventListener("scroll", schedule, true);
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      box.removeEventListener("scroll", schedule, true);
    };
  }, [from, to, route, lane]);

  return (
    <svg
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 size-full overflow-visible", animate && "thread-animate", className)}
      style={{ "--at": `${delay}s` } as React.CSSProperties}
      viewBox={shape ? `0 0 ${shape.width} ${shape.height}` : undefined}
      fill="none"
    >
      {shape && <path className="thread-path" d={shape.d} pathLength={1} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
