"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Small "Copy" button used in code panels and next to secrets. */
export function CopyButton({
  value,
  label = "Copy",
  className,
  bordered = false,
  tone = "stage",
}: {
  value: string;
  label?: string;
  className?: string;
  bordered?: boolean;
  /** "code" when the button sits on a night code panel. */
  tone?: "stage" | "code";
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard API needs a secure context; fall back for plain-http LAN hosts.
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : `${label} to clipboard`}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-[550] transition-colors",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
        tone === "code"
          ? copied
            ? "text-frame-ok"
            : "text-code-muted hover:bg-code-line hover:text-code-fg"
          : copied
            ? "text-ok-text"
            : "text-fg-3 hover:bg-surface-3 hover:text-fg",
        bordered && "border border-line-strong bg-surface hover:bg-surface-2",
        className,
      )}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
