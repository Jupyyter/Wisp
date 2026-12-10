"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * "On this page" for the API reference: a thread down the side with a knot on
 * the section that is currently on screen.
 */
export function DocsToc({ items }: { items: readonly (readonly [id: string, label: string])[] }) {
  const [current, setCurrent] = useState<string>(items[0]?.[0] ?? "");

  useEffect(() => {
    const sections = items.map(([id]) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;
    // A section is "current" once its heading has passed the upper third of the window.
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setCurrent(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -60% 0px" },
    );
    for (const s of sections) observer.observe(s);
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label="On this page" className="border-l-[1.5px] border-line-strong">
      {items.map(([id, label]) => {
        const active = id === current;
        return (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active ? "location" : undefined}
            className={cn("relative -ml-[1.5px] block border-l-[1.5px] py-1.5 pl-5 text-[15px] transition-colors", active ? "border-brand font-[550] text-fg" : "border-transparent text-fg-3 hover:text-fg")}
          >
            {active && <span className="absolute -left-[5.25px] top-1/2 size-[9px] -translate-y-1/2 rounded-full border-[1.5px] border-brand bg-bg" aria-hidden />}
            {label}
          </a>
        );
      })}
    </nav>
  );
}
