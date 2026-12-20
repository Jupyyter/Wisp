"use client";

import { X } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const sizes = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl" } as const;
const noop = () => () => {};

/** The X in the corner of every popup: a filled button, so it is easy to find in both themes. `frame` is for use on a painted panel. */
export function CloseButton({ frame = false, className, ...props }: React.ComponentProps<"button"> & { frame?: boolean }) {
  return (
    <button
      type="button"
      aria-label="Close"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
        frame ? "bg-frame-2 text-frame-fg hover:bg-frame-3" : "bg-surface-3 text-fg hover:bg-brand hover:text-brand-fg",
        className,
      )}
      {...props}
    >
      <X className="size-[1.375rem]" strokeWidth={2.25} />
    </button>
  );
}

/**
 * The part every dialog shares: a portal on <body>, a blurred overlay, and
 * the page behind made inert while the dialog is open — it can't be scrolled,
 * clicked or tabbed into; only the dialog can. Escape and a click on the
 * overlay close it (unless `dismissable` is false).
 */
export function DialogShell({
  open,
  onClose,
  dismissable = true,
  labelledBy,
  className,
  overlayClassName,
  children,
}: {
  open: boolean;
  onClose: () => void;
  dismissable?: boolean;
  labelledBy: string;
  className?: string;
  overlayClassName?: string;
  children: React.ReactNode;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // The dialog lives in a portal on <body>, which only exists in the browser.
  // A dialog that is open from the start (?adjust=pro) therefore appears right
  // after hydration, so the server HTML and the first browser render match.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

  // Read the latest props from the key handler without re-running the effect
  // below on every render (parents pass a new onClose each time).
  const onEscape = useEffectEvent(() => {
    if (dismissable) onClose();
  });

  useEffect(() => {
    if (!open || !hydrated) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Everything else on the page goes inert: no focus, clicks or keyboard
    // scrolling behind the dialog. Elements that were inert already (another
    // dialog underneath) are left as they were.
    const touched: Element[] = [];
    for (const el of Array.from(document.body.children)) {
      if (el === overlayRef.current || el.hasAttribute("inert") || el instanceof HTMLScriptElement || el.hasAttribute("data-stays-interactive")) continue;
      el.setAttribute("inert", "");
      touched.push(el);
    }

    // Move focus into the dialog (first field, otherwise the panel itself).
    const panel = panelRef.current;
    const focusable = panel?.querySelector<HTMLElement>("[data-autofocus], input:not([type=hidden]), textarea, select");
    (focusable ?? panel)?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      for (const el of touched) el.removeAttribute("inert");
    };
  }, [open, hydrated]);

  if (!open || !hydrated) return null;

  return createPortal(
    <div
      ref={overlayRef}
      className={cn("fixed inset-0 z-50 flex animate-fade-in items-end justify-center overflow-hidden bg-overlay p-0 backdrop-blur-[2px] sm:items-center sm:p-4", overlayClassName)}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && dismissable) onClose();
      }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} className={cn("popup animate-modal-in shadow-pop outline-none", className)}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  dismissable = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: keyof typeof sizes;
  dismissable?: boolean;
}) {
  const titleId = useId();
  return (
    <DialogShell
      open={open}
      onClose={onClose}
      dismissable={dismissable}
      labelledBy={titleId}
      className={cn("flex max-h-[92dvh] w-full flex-col rounded-t-4xl bg-bg sm:rounded-4xl", sizes[size])}
    >
      <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-7 sm:pt-7">
        <div className="min-w-0">
          <h2 id={titleId} className="title text-2xl text-fg">
            {title}
          </h2>
          {description && <p className="mt-1.5 text-[15px] leading-relaxed text-fg-2">{description}</p>}
        </div>
        {dismissable && <CloseButton onClick={onClose} className="-mr-1.5 -mt-1.5 sm:-mr-2.5 sm:-mt-2" />}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 px-5 pb-5 pt-1 sm:px-7 sm:pb-7">{footer}</div>}
    </DialogShell>
  );
}

/** Yes/No confirmation built on Modal. `onConfirm` may be async; the dialog shows a spinner meanwhile. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  busy?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      dismissable={!busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={busy} data-autofocus>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-base leading-relaxed text-fg-2">{description}</div>
    </Modal>
  );
}
