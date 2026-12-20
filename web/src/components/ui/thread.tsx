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
 * Draws the thread between two elements: a line from the centre of
 * `from` to the centre of `to` (CSS selectors, looked up inside the parent).
 *
 * Render it as a child of a `relative` wrapper that contains both ends, and
 * give the ends a solid background and a higher z-index so the line appears
 * to stop at their edge. It re-measures when the wrapper changes size or
 * anything inside it scrolls.
 *
 *   route="gutter"  leaves `from` sideways, turns in the gap after its
 *                   data-thread-clip container and arrives at `to` sideways,
 *                   so the line never crosses the content in between
 *   route="reach"   the same way out, then one soft curve across the gap
 *   route="side"    for ends that are stacked: out to the left of the
 *                   data-thread-clip container, down beside it, and in again
 */
export function ThreadLink({
  from,
  to,
  route,
  lane = 0,
  delay = 0,
  animate = false,
  className,
}: {
  from: string;
  to: string;
  route: "gutter" | "reach" | "side";
  /** Shifts a gutter route sideways so several threads do not overlap. */
  lane?: number;
  /** Seconds to wait before drawing (only with `animate`). */
  delay?: number;
  animate?: boolean;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [shape, setShape] = useState<Shape | null>(null);
  const [drawn, setDrawn] = useState(false); // once drawn it stays: hiding and showing it again must not replay it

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

      const clip = (a.closest<HTMLElement>("[data-thread-clip]") ?? a).getBoundingClientRect();

      let d: string;
      if (route === "reach") {
        const edge = clip.right - r.left;
        const end = rb.left - r.left;
        const half = (end - edge) / 2;
        d = `M${ra.right - r.left} ${y1}H${edge}C${edge + half} ${y1} ${end - half} ${y2} ${end} ${y2}`;
      } else if (route === "side") {
        const gx = Math.min(clip.left - r.left, x2) - 8;
        const bend = Math.min(10, Math.abs(y2 - y1) / 2);
        d = `M${ra.left - r.left} ${y1}H${gx + bend}Q${gx} ${y1} ${gx} ${y1 + bend}V${y2 - bend}Q${gx} ${y2} ${gx + bend} ${y2}H${rb.left - r.left}`;
      } else {
        const edge = clip.right - r.left;
        const gx = (edge + (rb.left - r.left)) / 2 + lane * 7;
        const dy = y2 - y1;
        const bend = Math.min(12, Math.abs(dy) / 2);
        const s = Math.sign(dy);
        d =
          bend < 1
            ? `M${x1} ${y1}H${x2}`
            : `M${x1} ${y1}H${gx - bend}Q${gx} ${y1} ${gx} ${y1 + s * bend}V${y2 - s * bend}Q${gx} ${y2} ${gx + bend} ${y2}H${x2}`;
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
    box.addEventListener("animationend", schedule); // an end that was still sliding into place
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      box.removeEventListener("scroll", schedule, true);
      box.removeEventListener("animationend", schedule);
    };
  }, [from, to, route, lane]);

  return (
    <svg
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 size-full overflow-visible", animate && !drawn && "thread-animate", className)}
      style={{ "--at": `${delay}s` } as React.CSSProperties}
      viewBox={shape ? `0 0 ${shape.width} ${shape.height}` : undefined}
      fill="none"
    >
      {shape && (
        <path className="thread-path" d={shape.d} pathLength={1} stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" onAnimationEnd={() => setDrawn(true)} />
      )}
    </svg>
  );
}
