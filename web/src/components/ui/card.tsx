import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A card on the wallpaper. With a `title` it says what it is about at its top,
 * with at most one `action` beside it.
 */
export function Card({
  title,
  icon,
  description,
  action,
  className,
  children,
  ...props
}: Omit<React.HTMLAttributes<HTMLElement>, "title"> & { title?: string; icon?: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className={cn("min-w-0 rounded-3xl bg-bg p-5 shadow-card sm:p-7 lg:rounded-4xl", className)} aria-label={title} {...props}>
      {title && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="title flex items-center gap-2.5 text-xl text-fg">
              {icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text [&_svg]:size-5">{icon}</span>}
              {title}
            </h2>
            {description && <div className="mt-1.5 text-[15px] leading-relaxed text-fg-3">{description}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = "neutral" | "ok" | "warn" | "danger" | "brand" | "info" | "human";

const badgeTones: Record<Tone, string> = {
  neutral: "bg-surface-3 text-fg-2",
  ok: "bg-ok-soft text-ok-text",
  warn: "bg-warn-soft text-warn-text",
  danger: "bg-danger-soft text-danger-text",
  brand: "bg-brand text-brand-fg",
  info: "bg-info-soft text-info-text",
  human: "bg-human text-human-fg",
};

const textTones: Record<Tone, string> = {
  neutral: "text-fg-3",
  ok: "text-ok-text",
  warn: "text-warn-text",
  danger: "text-danger-text",
  brand: "text-brand-text",
  info: "text-info-text",
  human: "text-human-text",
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

/**
 * A short status. `dot` adds a solid marker in the tone's colour and `pulse`
 * makes it breathe (work in progress). `plain` drops the box, for lists where
 * the same status repeats row after row.
 */
export function Badge({
  tone = "neutral",
  dot = false,
  pulse = false,
  plain = false,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  pulse?: boolean;
  plain?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-[600]",
        plain ? textTones[tone] : cn("rounded-full px-2.5 py-1 leading-none", badgeTones[tone]),
        className,
      )}
    >
      {dot && <span className={cn("size-2 shrink-0 rounded-full", plain ? dotTones[tone] : "bg-current", pulse && "animate-pulse")} aria-hidden />}
      {children}
    </span>
  );
}

/** What a page says when there is nothing on it yet: what belongs here, and how to start. `as` is for where its title is the page's. */
export function EmptyState({
  as: Heading = "h2",
  picture,
  title,
  description,
  action,
  className,
}: {
  as?: "h1" | "h2";
  picture?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {picture && <div className="mb-6">{picture}</div>}
      <Heading className="title text-balance text-2xl text-fg">{title}</Heading>
      {description && <p className="mt-2.5 text-pretty text-base leading-relaxed text-fg-2">{description}</p>}
      {action && <div className="mt-7 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** The title of a page, on the wallpaper above its cards, with at most one action beside it. */
export function PageHeader({ title, icon, description, action }: { title: string; icon?: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 lg:mb-6">
      <div className="flex min-w-0 items-center gap-3.5">
        {icon && <span className="hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-fg shadow-soft sm:flex [&_svg]:size-6">{icon}</span>}
        <div className="min-w-0">
          <h1 className="title text-[1.75rem] text-fg lg:text-[2rem]">{title}</h1>
          {description && <p className="mt-0.5 text-[15px] text-fg-2">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
