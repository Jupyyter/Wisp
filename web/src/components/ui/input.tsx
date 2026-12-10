import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-fg placeholder:text-fg-4 transition-[border-color,box-shadow] hover:border-fg-4 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-ring disabled:opacity-60";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, "min-h-24 py-2.5 leading-relaxed", className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[13px] font-[550] text-fg", className)} {...props} />;
}

export function Hint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("mt-1.5 text-[13px] leading-snug text-fg-3", className)} {...props} />;
}

/**
 * A labelled form field. The label wraps the control, so clicking the label
 * focuses it and assistive technology announces the field by name. An
 * optional `action` (e.g. "Forgot password?") sits on the label's line,
 * outside the label itself.
 */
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
    <div className="relative">
      {action && <div className="absolute right-0 top-0 flex items-baseline">{action}</div>}
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-[550] text-fg">{label}</span>
        {children}
      </label>
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

/** Inline code chip with the same look everywhere. */
export function Code({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <code className={cn("code-inline", className)} {...props} />;
}

/** Tinted notice box (info / success / warning / danger / neutral). */
export function Notice({
  tone = "info",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: "info" | "ok" | "warn" | "danger" | "neutral" }) {
  const tones = {
    info: "bg-info-soft text-info-text",
    ok: "bg-ok-soft text-ok-text",
    warn: "bg-warn-soft text-warn-text",
    danger: "bg-danger-soft text-danger-text",
    neutral: "bg-surface-2 text-fg-2",
  } as const;
  return (
    <div className={cn("rounded-xl px-4 py-3 text-sm leading-relaxed", tones[tone], className)} {...props}>
      {children}
    </div>
  );
}
