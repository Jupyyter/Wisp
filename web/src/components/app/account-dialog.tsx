"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CreditCard, Gauge, Loader2, UserRound, type LucideIcon } from "lucide-react";
import { ProfileSettings } from "@/components/app/account-settings";
import { accountTab, closeAccount, openAccount, type AccountTab } from "@/components/app/account-store";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Code, Notice } from "@/components/ui/input";
import { CloseButton, DialogShell } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { LIMIT_INFO, PLAN_CATALOG, type Limit, type Limits, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

type Card = { brand: string; last4: string; expMonth: number; expYear: number };

type Summary = {
  profile: { name: string; email: string; emailVerified: boolean; image: string | null; hasPassword: boolean };
  billing: {
    plan: PlanId;
    mode: "stripe" | "demo" | "off";
    testMode: boolean;
    status: string | null;
    periodEnd: string | null;
    cancelScheduled: boolean;
    hasCustomer: boolean;
    card: Card | null;
  };
  usage: Record<keyof Limits, number>;
  chatbots: (Look & { id: string; name: string; messages: number; sources: number; managers: number })[];
};

const TABS: { id: AccountTab; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "usage", label: "Usage", icon: Gauge },
];

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

async function fetchSummary(): Promise<Summary> {
  const res = await fetch("/api/account", { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as Summary;
}

/* ------------------------------------------------------------------ */
/* The popup                                                           */
/* ------------------------------------------------------------------ */

/**
 * Account settings: one popup in the middle of the window for everything that
 * belongs to the person rather than to a chatbot — Profile (how others see
 * them, username, password), Billing (the plan, the saved card, invoices) and
 * Usage (what all of the person's chatbots use, against the plan's limits).
 * The page behind is blurred and inert; a click outside or the close button
 * dismisses it.
 *
 * It is open exactly while the address says `?account=profile|billing|usage`
 * (see account-store.tsx): the profile menu, links and Stripe's return pages
 * all open it that way, and so does the browser's Back button.
 */
function AccountDialog() {
  const params = useSearchParams();
  const tab = accountTab(params);
  const open = tab !== null;
  const router = useRouter();
  const titleId = useId();
  const [data, setData] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  const stageRef = useRef<HTMLElement>(null);

  // Each opening starts from fresh figures: never show what the popup held the last time
  // (after paying, a stale "Free plan" would flash before "Pro plan").
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setData(null);
      setFailed(false);
    }
  }

  // What Stripe reported when it sent the browser back (?checkout=success, ?card=saved…). It is shown
  // until the tab changes or the popup closes, and leaves the address at once so nothing repeats it.
  // `params` can lag behind the address for a moment, so each report is taken over only once.
  const checkout = params.get("checkout");
  const card = params.get("card");
  const reported = open && (checkout || card) ? `${checkout} ${card}` : null;
  const [taken, setTaken] = useState<string | null>(null);
  const [report, setReport] = useState<{ tab: AccountTab | null; checkout: string | null; card: string | null }>({ tab: null, checkout: null, card: null });
  if (reported !== taken) {
    setTaken(reported);
    if (reported) setReport({ tab, checkout, card });
  } else if (report.tab !== tab) {
    setReport({ tab, checkout: null, card: null });
  }
  useEffect(() => {
    if (!open) return;
    const url = new URL(window.location.href);
    const once = ["checkout", "card", "plan"].filter((key) => url.searchParams.has(key));
    if (once.length === 0) return;
    for (const key of once) url.searchParams.delete(key);
    window.history.replaceState(null, "", url);
  }, [open, params]);

  // Each tab starts at its top, not where the previous one was scrolled to.
  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  const load = useCallback(
    () =>
      fetchSummary().then(
        (summary) => {
          setData(summary);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [],
  );

  // Fresh figures every time the popup opens.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetchSummary().then(
      (summary) => {
        if (!alive) return;
        setData(summary);
        setFailed(false);
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [open]);

  /** After a change: reload the popup's figures and the page (the menu shows the name, picture and plan). */
  const changed = useCallback(() => {
    void load();
    router.refresh();
  }, [load, router]);

  return (
    <DialogShell
      open={open}
      onClose={closeAccount}
      labelledBy={titleId}
      overlayClassName="items-stretch sm:items-center"
      className="on-frame wallpaper flex h-dvh w-full flex-col overflow-hidden bg-frame text-frame-fg sm:h-[min(43rem,calc(100dvh-2rem))] sm:max-w-[66rem] sm:flex-row sm:rounded-4xl sm:p-2.5"
    >
      {/* Navigation, on the painted panel like the app's own */}
      <aside className="flex shrink-0 flex-col px-3 pb-3 pt-3 sm:w-60 sm:pl-0.5 sm:pr-3 sm:pt-1">
        <div className="flex min-h-12 items-center justify-between gap-3 px-2.5">
          <h2 id={titleId} className="title text-xl text-frame-fg">
            Account settings
          </h2>
          <CloseButton frame onClick={closeAccount} className="sm:hidden" />
        </div>

        <nav className="mt-3 flex gap-1 overflow-x-auto sm:flex-col" aria-label="Account settings">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setReport({ tab: t.id, checkout: null, card: null });
                  openAccount(t.id);
                }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring max-sm:flex-1 max-sm:justify-center",
                  active ? "bg-pill font-[620] text-pill-fg shadow-soft" : "font-[480] text-frame-fg-2 hover:bg-white/10 hover:text-frame-fg",
                )}
              >
                <t.icon className="size-5" strokeWidth={2} />
                {t.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* The page, on a card. The X stays in its corner while the page scrolls. */}
      <div className="on-stage relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-t-3xl bg-bg text-fg sm:rounded-3xl">
        <CloseButton onClick={closeAccount} className="absolute right-5 top-5 z-10 hidden sm:flex" />
        <section
          ref={stageRef}
          tabIndex={0}
          aria-label={TABS.find((t) => t.id === tab)?.label}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-t-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ring sm:rounded-3xl"
        >
          <div className="px-5 py-6 sm:px-9 sm:py-8">
            {!data ? (
              failed ? (
                <Notice tone="danger">
                  Couldn&apos;t load your account.{" "}
                  <button type="button" className="font-[600] underline underline-offset-4" onClick={() => void load()}>
                    Try again
                  </button>
                </Notice>
              ) : (
                <div className="flex h-60 items-center justify-center text-fg-3" aria-busy="true" aria-label="Loading">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              )
            ) : tab === "profile" ? (
              <>
                <TabHeader title="Profile" />
                <ProfileSettings name={data.profile.name} email={data.profile.email} image={data.profile.image} hasPassword={data.profile.hasPassword} onChanged={changed} />
              </>
            ) : tab === "billing" ? (
              <BillingTab data={data} checkout={report.checkout} cardNotice={report.card} onChanged={changed} />
            ) : (
              <UsageTab data={data} />
            )}
          </div>
        </section>
      </div>
    </DialogShell>
  );
}

/** The account popup. Reading the address needs a Suspense boundary; until then there is nothing to show. */
export function AccountPopup() {
  return (
    <Suspense fallback={null}>
      <AccountDialog />
    </Suspense>
  );
}

function TabHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pr-12">
      <div className="min-w-0">
        <h3 className="title text-[1.75rem] text-fg">{title}</h3>
        {description && <p className="mt-1 text-base text-fg-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Billing                                                             */
/* ------------------------------------------------------------------ */

type InvoiceRow = { id: string; number: string | null; date: string; amount: string; status: string; url: string | null };

const brandName = (brand: string) => (brand === "amex" ? "American Express" : brand.charAt(0).toUpperCase() + brand.slice(1));

/**
 * Billing: the plan and what it costs (and a way to change it), then one line
 * each for the next payment, the card those payments use, and the invoices.
 */
function BillingTab({ data, checkout, cardNotice, onChanged }: { data: Summary; checkout: string | null; cardNotice: string | null; onChanged: () => void }) {
  const b = data.billing;
  const plan = PLAN_CATALOG[b.plan];
  const card = b.card;
  const demo = b.mode === "demo" || b.status === "demo";
  const periodEnd = b.periodEnd ? dateFmt.format(new Date(b.periodEnd)) : null;
  const renewing = b.plan === "pro" && !demo && !b.cancelScheduled;
  const [busy, setBusy] = useState<"card" | "remove" | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);

  useEffect(() => {
    if (b.mode !== "stripe" || !b.hasCustomer) return;
    let alive = true;
    fetch("/api/account/invoices", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { invoices: [] }))
      .then((j: { invoices: InvoiceRow[] }) => alive && setInvoices(j.invoices))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [b.mode, b.hasCustomer, b.plan]);

  async function addCard() {
    setBusy("card");
    try {
      const res = await fetch("/api/billing/card", { method: "POST" });
      const out = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !out.url) {
        toast.error("Could not open the card page", out.error);
        setBusy(null);
        return;
      }
      window.location.assign(out.url); // Stripe's page; it sends the browser back to Billing
    } catch {
      toast.error("Could not open the card page", "Network error. Please try again.");
      setBusy(null);
    }
  }

  async function removeCard() {
    setBusy("remove");
    const res = await fetch("/api/billing/card", { method: "DELETE" });
    const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setBusy(null);
    setConfirmRemove(false);
    if (!res.ok || !out.ok) return toast.error("Could not remove the card", out.error);
    toast.success("Card removed");
    onChanged();
  }

  // What the next payment is, in a few words.
  let next: { value: string; note?: string };
  if (b.plan === "free") next = { value: "None" };
  else if (demo) next = { value: "None", note: "Demo billing: nothing is charged." };
  else if (b.cancelScheduled) next = { value: "None", note: `Pro ends on ${periodEnd ?? "the last day you paid for"}, then your account moves to Free.` };
  else if (b.status === "past_due") next = { value: "Overdue" };
  else next = { value: `$${plan.priceMonthly} on ${periodEnd ?? "the same day next month"}`, note: "Pro renews every month until you switch back to Free." };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 pb-7 sm:pr-12">
        <div className="min-w-0">
          <h3 className="title text-[1.75rem] text-fg">{plan.name} plan</h3>
          <p className="mt-1 text-base text-fg-3">{plan.priceMonthly === 0 ? "Costs nothing." : `$${plan.priceMonthly} a month.`}</p>
        </div>
        {/* On one line with the title and the X */}
        <Link href="/app/plans" className={buttonClass({ className: "-mt-1" })}>
          Change plan
        </Link>
      </div>

      {/* What Stripe's page reported when it sent the browser back, or what is wrong with the plan. */}
      {checkout === "success" && (
        <Notice tone="ok" className="mb-6">
          <strong className="font-[650]">Welcome to Pro.</strong> The payment went through and the plan is active.
        </Notice>
      )}
      {checkout === "pending" && (
        <Notice tone="info" className="mb-6">
          Stripe is still confirming the payment. The plan switches to Pro as soon as it does; open Billing again in a moment.
        </Notice>
      )}
      {checkout === "invalid" && (
        <Notice tone="danger" className="mb-6">
          That checkout link doesn&apos;t belong to your account, so nothing changed.
        </Notice>
      )}
      {checkout === "cancelled" && (
        <Notice tone="neutral" className="mb-6">
          Checkout cancelled. Nothing was charged.
        </Notice>
      )}
      {cardNotice === "saved" && (
        <Notice tone="ok" className="mb-6">
          <strong className="font-[650]">Card saved.</strong> {renewing ? "Pro is charged to it every month from now on." : "It's ready for when you choose Pro."}
        </Notice>
      )}
      {cardNotice === "pending" && (
        <Notice tone="info" className="mb-6">
          Stripe is still confirming the card. Open Billing again in a moment.
        </Notice>
      )}
      {cardNotice === "invalid" && (
        <Notice tone="danger" className="mb-6">
          That card page doesn&apos;t belong to your account, so nothing changed.
        </Notice>
      )}
      {cardNotice === "cancelled" && (
        <Notice tone="neutral" className="mb-6">
          No card was added.
        </Notice>
      )}
      {b.status === "past_due" && b.plan === "pro" && (
        <Notice tone="danger" className="mb-6">
          Your last payment failed. Replace the card below to keep Pro.
        </Notice>
      )}

      <Line label="Next payment">
        <p className="text-base font-[620] text-fg">{next.value}</p>
        {next.note && <p className="mt-0.5 text-[15px] text-fg-3">{next.note}</p>}
      </Line>

      <Line label="Payment card">
        {b.mode !== "stripe" ? (
          <p className="text-[15px] leading-relaxed text-fg-3">
            {b.mode === "demo" ? (
              "Cards are saved through Stripe. This server runs demo billing, so plans change without one."
            ) : (
              <>
                Payments aren&apos;t connected on this server yet. Add a Stripe test key (<Code>STRIPE_SECRET_KEY=sk_test_…</Code>) to <Code>.env</Code> and restart; nothing is really
                charged in test mode.
              </>
            )}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              {card ? (
                <>
                  <CardMark brand={card.brand} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-[600] text-fg">
                      {brandName(card.brand)} •••• {card.last4}
                    </div>
                    <div className="text-sm text-fg-3">
                      Expires {String(card.expMonth).padStart(2, "0")}/{card.expYear}
                    </div>
                  </div>
                </>
              ) : (
                <p className="min-w-0 flex-1 text-[15px] text-fg-2">{renewing ? "None saved. Add one so Pro keeps renewing." : "None saved. With one, switching to Pro takes one click."}</p>
              )}
              <div className="flex gap-2">
                <Button variant={card ? "outline" : "primary"} size="sm" onClick={addCard} loading={busy === "card"}>
                  {card ? "Replace" : "Add card"}
                </Button>
                {card && !renewing && !confirmRemove && (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(true)}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
            {confirmRemove && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3">
                <p className="text-sm text-fg-2">Remove this card? You can add one again at any time.</p>
                <div className="flex gap-2">
                  <Button variant="danger" size="sm" onClick={removeCard} loading={busy === "remove"}>
                    Remove card
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(false)} disabled={busy === "remove"}>
                    Keep it
                  </Button>
                </div>
              </div>
            )}
            <p className="mt-3 text-sm leading-relaxed text-fg-3">
              You enter it on Stripe&apos;s page and it stays with Stripe; Wisp only sees the last four digits.
              {b.testMode && " Test mode: use 4242 4242 4242 4242 with any future date and CVC."}
            </p>
          </>
        )}
      </Line>

      {invoices.length > 0 && (
        <Line label="Invoices">
          <ul className="-mt-2.5 divide-y divide-line">
            {invoices.map((inv) => (
              <li key={inv.id} className="flex items-center gap-4 py-2.5 text-[15px]">
                <span className="min-w-0 flex-1 truncate text-fg" title={inv.number ?? undefined}>
                  {dateFmt.format(new Date(inv.date))}
                </span>
                <span className="tabular-nums text-fg-2">{inv.amount}</span>
                <Badge plain tone={inv.status === "paid" ? "ok" : inv.status === "open" ? "warn" : "neutral"} className="w-16 text-sm">
                  {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                </Badge>
                {inv.url ? (
                  <a href={inv.url} target="_blank" rel="noopener noreferrer" className="inline-flex w-14 items-center justify-end gap-1 text-sm font-[600] text-brand-text hover:underline">
                    Open <ArrowUpRight className="size-3.5" />
                  </a>
                ) : (
                  <span className="w-14" />
                )}
              </li>
            ))}
          </ul>
        </Line>
      )}
    </>
  );
}

/** One fact of the Billing tab: its name on the left, the rest on the right, a rule above. */
function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-2 border-t border-line py-6 md:grid-cols-[9.5rem_minmax(0,1fr)]">
      <h4 className="text-base font-[620] text-fg">{label}</h4>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** A small card face with the brand written on it. */
function CardMark({ brand }: { brand: string }) {
  const label = brand === "visa" ? "VISA" : brand === "mastercard" ? "MC" : brand === "amex" ? "AMEX" : brand.slice(0, 4).toUpperCase();
  return (
    <span className="flex h-10 w-[3.75rem] shrink-0 items-end justify-end rounded-lg bg-fg px-2 pb-1.5 text-[11px] font-[700] italic tracking-[0.06em] text-bg" aria-hidden>
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Usage                                                               */
/* ------------------------------------------------------------------ */

function UsageTab({ data }: { data: Summary }) {
  const plan = PLAN_CATALOG[data.billing.plan];
  const nextReset = useNextMonth();

  return (
    <>
      <TabHeader title="Usage" description={`Everything your chatbots use, against the limits of the ${plan.name} plan.`} />

      <div className="grid gap-3 md:grid-cols-2">
        {LIMIT_INFO.map((info) => (
          <Meter
            key={info.key}
            label={info.label}
            hint={info.key === "messagesPerMonth" && nextReset ? `Questions your chatbots were asked, playground included. Starts again on ${nextReset}.` : info.hint}
            used={data.usage[info.key]}
            limit={plan.limits[info.key]}
          />
        ))}
      </div>

      {data.chatbots.length > 0 && (
        <section className="mt-8" aria-labelledby="by-chatbot-heading">
          <table className="w-full text-base">
            <caption id="by-chatbot-heading" className="pb-2 text-left text-lg font-[640] tracking-[-0.01em] text-fg">
              By chatbot
            </caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-fg-3">
                <th className="py-2 pr-4 font-[550]">
                  <span className="sr-only">Chatbot</span>
                </th>
                <th className="py-2 pl-4 text-right font-[550]">Messages</th>
                <th className="py-2 pl-4 text-right font-[550]">Sources</th>
                <th className="hidden py-2 pl-4 text-right font-[550] sm:table-cell">Managers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.chatbots.map((c) => (
                <tr key={c.id}>
                  <td className="w-full max-w-0 py-3 pr-4">
                    <span className="flex min-w-0 items-center gap-3 font-[600] text-fg">
                      <ChatbotPicture {...c} className="size-9" />
                      <span className="truncate">{c.name}</span>
                    </span>
                  </td>
                  <td className="py-3 pl-4 text-right tabular-nums text-fg-2">{c.messages.toLocaleString("en-US")}</td>
                  <td className="py-3 pl-4 text-right tabular-nums text-fg-2">{c.sources.toLocaleString("en-US")}</td>
                  <td className="hidden whitespace-nowrap py-3 pl-4 text-right tabular-nums text-fg-2 sm:table-cell">{c.managers === 0 ? "Just you" : `You + ${c.managers}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-fg-3">Chatbots you were invited to aren&apos;t here: they use their owner&apos;s plan.</p>
        </section>
      )}
    </>
  );
}

/** "Jan 1" — when the monthly message count starts again (read in the browser, after hydration). */
function useNextMonth() {
  return useSyncExternalStore(
    noopSubscribe,
    () => {
      const now = new Date();
      return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(now.getFullYear(), now.getMonth() + 1, 1));
    },
    () => null,
  );
}
const noopSubscribe = () => () => {};

/**
 * How much of a limit is used: the figures, and a meter that turns yellow at
 * 80% and red when full. A limit the plan doesn't have is just the count.
 */
function Meter({ label, hint, used, limit }: { label: string; hint: string; used: number; limit: Limit }) {
  const pct = limit === null ? 0 : Math.min(100, (used / Math.max(1, limit)) * 100);
  const tone = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-human" : "bg-brand";
  return (
    <div className="rounded-3xl bg-surface-2 p-5">
      <h4 className="text-[15px] font-[600] text-fg-2">{label}</h4>
      <p className="mt-1.5 flex items-baseline gap-2">
        <span className={cn("text-[2.25rem] font-[700] leading-none tracking-[-0.035em]", pct >= 100 ? "text-danger-text" : "text-fg")}>{used.toLocaleString("en-US")}</span>
        <span className="text-base text-fg-3">{limit === null ? "no limit" : `of ${limit.toLocaleString("en-US")}`}</span>
      </p>
      {limit !== null && (
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
          <div className={cn("h-full rounded-full", tone)} style={{ width: `${Math.max(pct, used > 0 ? 2 : 0)}%` }} />
        </div>
      )}
      <p className="mt-3 text-sm leading-snug text-fg-3">{hint}</p>
    </div>
  );
}
