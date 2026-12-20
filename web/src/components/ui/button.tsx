import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * primary        the main action on a page, in the chatbot's colour
 * human          an action taken as a person: replying, taking a conversation over (yellow)
 * outline, ghost quiet actions
 * danger, danger-ghost  destructive actions
 * light          the main action on a painted panel
 */
type Variant = "primary" | "human" | "ghost" | "danger" | "outline" | "danger-ghost" | "light";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-brand-fg shadow-soft hover:bg-brand-hover",
  human: "bg-human text-human-fg shadow-soft hover:bg-human-hover",
  outline: "border-[1.5px] border-line-strong bg-surface text-fg hover:border-brand hover:bg-brand-soft",
  ghost: "text-fg-2 hover:bg-surface-3 hover:text-fg",
  danger: "bg-danger text-white shadow-soft hover:bg-danger-hover dark:text-[#2b0410]",
  "danger-ghost": "text-fg-3 hover:bg-danger-soft hover:text-danger-text",
  light: "bg-pill text-pill-fg shadow-soft hover:bg-white/90 dark:hover:opacity-90",
};

const sizes: Record<Size, string> = {
  sm: "h-9 rounded-lg px-3.5 text-sm gap-1.5",
  md: "h-11 rounded-xl px-[1.125rem] text-[15px] gap-2",
  lg: "h-[3.25rem] rounded-2xl px-6 text-[17px] gap-2.5",
  icon: "size-10 rounded-xl",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function buttonClass({ variant = "primary", size = "md", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-[600] transition-colors",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
    "disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ className, variant, size, loading, disabled, children, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass({ variant, size, className })} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
