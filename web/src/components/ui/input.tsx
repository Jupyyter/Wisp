import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-fg shadow-[0_1px_2px_rgb(0_0_0/0.03)] placeholder:text-fg-4 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-ring disabled:opacity-60";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-24 py-2.5 leading-relaxed", className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[13px] font-medium text-fg-2", className)} {...props} />;
}

export function Hint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("mt-1.5 text-xs text-fg-3", className)} {...props} />;
}

export function Field({
  label,
  hint,
  action,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>{label}</Label>
        {action}
      </div>
      {children}
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

/** Inline code chip with the same look everywhere. */
export function Code({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <code className={cn("code-inline", className)} {...props} />;
}

/** Coloured notice box (info / success / warning / danger). */
export function Notice({
  tone = "info",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: "info" | "ok" | "warn" | "danger" | "neutral" }) {
  const tones = {
    info: "border-info-line bg-info-soft text-info-text",
    ok: "border-ok-line bg-ok-soft text-ok-text",
    warn: "border-warn-line bg-warn-soft text-warn-text",
    danger: "border-danger-line bg-danger-soft text-danger-text",
    neutral: "border-line bg-surface-2 text-fg-2",
  } as const;
  return (
    <div className={cn("rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed", tones[tone], className)} {...props}>
      {children}
    </div>
  );
}
