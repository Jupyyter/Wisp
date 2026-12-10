"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";
import { ProjectTile } from "@/components/app/project-tile";
import { useDismiss } from "@/components/app/user-menu";
import { projectHome } from "@/lib/links";
import { ROLE_INFO, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export type SwitcherProject = { id: string; slug: string; name: string; role: Role; accentColor: string; waiting?: number };

const describe = (p: SwitcherProject) => ROLE_INFO[p.role].label;

/**
 * The project you are in, and the way to the others: at the top of the rail
 * (and in the phone top bar). Lists every project you belong to, with a count
 * where customers are waiting for a person, then "All projects" and "New project".
 */
export function ProjectSwitcher({
  current,
  projects,
  variant = "rail",
}: {
  current: SwitcherProject | null;
  projects: SwitcherProject[];
  variant?: "rail" | "bar";
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const waitingElsewhere = projects.filter((p) => p.id !== current?.id).reduce((n, p) => n + (p.waiting ?? 0), 0);

  return (
    <div ref={ref} className={cn("relative", variant === "bar" && "min-w-0")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={current ? `Project: ${current.name}. Switch project` : "Choose a project"}
        className={cn(
          "flex items-center text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
          variant === "rail"
            ? "w-full gap-3 rounded-2xl border border-frame-line px-2 py-2 hover:border-frame-fg-3/40 hover:bg-frame-2/70"
            : "min-w-0 gap-2.5 rounded-full py-1 pl-1 pr-2.5 hover:bg-frame-2",
          open && "bg-frame-2",
        )}
      >
        {current ? (
          <ProjectTile name={current.name} color={current.accentColor} className={variant === "rail" ? "size-9" : "size-8 text-sm"} />
        ) : (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[0.7rem] border border-dashed border-frame-fg-3 text-frame-fg-3">
            <LayoutGrid className="size-4" strokeWidth={1.75} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-[600] leading-tight text-frame-fg">{current ? current.name : "Choose a project"}</span>
          {variant === "rail" && <span className="mt-0.5 block truncate text-xs leading-tight text-frame-fg-3">{current ? describe(current) : projects.length === 1 ? "1 project" : `${projects.length} projects`}</span>}
        </span>
        {waitingElsewhere > 0 && !open && (
          <span className="size-2 shrink-0 rounded-full bg-frame-human" title={`${waitingElsewhere} waiting for a human in your other projects`} aria-hidden />
        )}
        <ChevronsUpDown className="size-3.5 shrink-0 text-frame-fg-3" />
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            "on-stage absolute z-40 mt-2 w-[18rem] max-w-[calc(100vw-2rem)] animate-fade-in rounded-2xl border border-line bg-surface p-1.5 text-fg shadow-pop",
            "left-0 top-full",
          )}
        >
          <div className="px-2.5 pb-1.5 pt-1.5 text-xs font-[550] text-fg-3">Your projects</div>
          <div className="max-h-[min(22rem,60vh)] overflow-y-auto">
            {projects.map((p) => {
              const isCurrent = p.id === current?.id;
              return (
                <Link
                  key={p.id}
                  href={projectHome(p.slug)}
                  role="menuitem"
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors",
                    isCurrent ? "bg-brand-soft" : "hover:bg-surface-2",
                  )}
                >
                  <ProjectTile name={p.name} color={p.accentColor} className="size-8 text-sm" />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm leading-tight", isCurrent ? "font-[600] text-brand-text" : "font-[550] text-fg")}>{p.name}</span>
                    <span className="block truncate text-xs leading-tight text-fg-3">{describe(p)}</span>
                  </span>
                  {(p.waiting ?? 0) > 0 && (
                    <span
                      className="min-w-5 rounded-full bg-human px-1.5 text-center text-[11px] font-bold leading-5 text-human-fg tabular-nums"
                      title={`${p.waiting} waiting for a human`}
                    >
                      {p.waiting}
                    </span>
                  )}
                  {isCurrent && <Check className="size-4 shrink-0 text-brand-text" />}
                </Link>
              );
            })}
          </div>
          <div className="mt-1.5 border-t border-line pt-1.5">
            <Link href="/app/projects" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg">
              <LayoutGrid className="size-4 text-fg-4" strokeWidth={1.75} /> All projects
            </Link>
            <Link href="/app/new" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg">
              <Plus className="size-4 text-fg-4" strokeWidth={1.75} /> New project
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
