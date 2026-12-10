import * as React from "react";
import { cn } from "@/lib/utils";

/** A panel on the stage: flat, one hairline, no shadow. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-surface", className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-6 pt-5", className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-fg-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 py-5", className)} {...props} />;
}

export type Tone = "neutral" | "ok" | "warn" | "danger" | "brand" | "info" | "human";

const badgeTones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-2",
  ok: "bg-ok-soft text-ok-text",
  warn: "bg-warn-soft text-warn-text",
  danger: "bg-danger-soft text-danger-text",
  brand: "bg-brand-soft text-brand-text",
  info: "bg-info-soft text-info-text",
  human: "bg-human-soft text-human-text",
};

const dotTones: Record<Tone, string> = {
  neutral: "bg-fg-4",
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
  brand: "bg-brand",
  info: "bg-info",
  human: "bg-human",
};

/** Small status pill. `dot` adds a solid marker in the tone's colour; `pulse` makes it breathe (work in progress). */
export function Badge({
  tone = "neutral",
  dot = false,
  pulse = false,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-xs font-[550]", badgeTones[tone], className)}>
      {dot && <span className={cn("size-1.5 shrink-0 rounded-full", dotTones[tone], pulse && "animate-pulse")} aria-hidden />}
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-surface-2/70 px-6 py-16 text-center">
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-full border-[1.5px] border-brand-line text-brand-text">{icon}</div>}
      <h2 className="title text-xl text-fg">{title}</h2>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-fg-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="title text-[2rem] text-fg">{title}</h1>
        {description && <p className="mt-1.5 text-[15px] text-fg-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}
