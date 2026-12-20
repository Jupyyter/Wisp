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
  /** "code" when the button sits on a code panel. */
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
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-[600] transition-colors",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
        tone === "code"
          ? copied
            ? "text-[#7df0bd]"
            : "text-code-muted hover:bg-code-line hover:text-code-fg"
          : copied
            ? "text-ok-text"
            : "text-fg-3 hover:bg-surface-3 hover:text-fg",
        bordered && "border-[1.5px] border-line-strong bg-surface text-fg hover:border-brand hover:bg-brand-soft",
        className,
      )}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
