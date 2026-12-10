import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * primary        the main action on a page (iris)
 * human          an action taken as a person: replying, taking a conversation over (ember)
 * secondary      a strong but neutral action (ink)
 * outline, ghost quiet actions
 * danger, danger-ghost  destructive actions
 * inverse, frame, frame-outline  for use on the frame (rail, hero, header)
 */
type Variant = "primary" | "human" | "secondary" | "ghost" | "danger" | "outline" | "danger-ghost" | "inverse" | "frame" | "frame-outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-brand-fg hover:bg-brand-hover",
  human: "bg-human text-human-fg hover:bg-human-hover",
  secondary: "bg-fg text-bg hover:opacity-90",
  outline: "border border-line-strong bg-surface text-fg hover:border-fg-4 hover:bg-surface-2",
  ghost: "text-fg-2 hover:bg-surface-2 hover:text-fg",
  danger: "bg-danger text-white hover:bg-danger-hover",
  "danger-ghost": "text-fg-3 hover:bg-danger-soft hover:text-danger-text",
  inverse: "bg-frame-fg text-frame hover:bg-frame-fg-2",
  frame: "text-frame-fg-2 hover:bg-frame-2 hover:text-frame-fg",
  "frame-outline": "border border-frame-line text-frame-fg hover:border-frame-fg-3 hover:bg-frame-2",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[13px] gap-1.5",
  md: "h-10 px-[1.125rem] text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
  icon: "size-8",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function buttonClass({ variant = "primary", size = "md", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-full font-[550] transition-colors",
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
