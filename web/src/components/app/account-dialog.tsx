"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { CreditCard, ExternalLink, Gauge, Loader2, UserRound, X, type LucideIcon } from "lucide-react";
import { ProfileSettings, SectionTitle } from "@/components/app/account-settings";
import { CLOSED_ACCOUNT, closeAccount, openAccount, readAccount, subscribeAccount, type AccountTab } from "@/components/app/account-store";
import { ProjectTile } from "@/components/app/project-tile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Code, Notice } from "@/components/ui/input";
import { DialogShell } from "@/components/ui/modal";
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
  projects: { id: string; name: string; image: string | null; accentColor: string; messages: number; sources: number; members: number }[];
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
 * belongs to the person rather than to a project — Profile (how others see
 * them, username, password), Billing (the plan, the saved card, invoices) and
 * Usage (what all of the person's projects use, against the plan's limits).
 * The page behind is blurred and inert; a click outside or the close button
 * dismisses it.
 *
 * Opened by the profile menu, by `openAccount()`, or by a link with
 * `?account=profile|billing|usage` (Stripe sends people back that way).
 */
function AccountDialog() {
  const s = useSyncExternalStore(subscribeAccount, readAccount, () => CLOSED_ACCOUNT);
  const router = useRouter();
  const titleId = useId();
  const [data, setData] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  const stageRef = useRef<HTMLElement>(null);

  // Each opening starts from fresh figures: never show what the popup held the last time
  // (after paying, a stale "Free plan" would flash before "Pro plan").
  const [wasOpen, setWasOpen] = useState(s.open);
  if (s.open !== wasOpen) {
    setWasOpen(s.open);
    if (s.open) {
      setData(null);
      setFailed(false);
    }
  }

  // Each tab starts at its top, not where the previous one was scrolled to.
  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 });
  }, [s.tab, s.open]);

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
    if (!s.open) return;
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
  }, [s.open]);

  /** After a change: reload the popup's figures and the page (the menu shows the name, picture and plan). */
  const changed = useCallback(() => {
    void load();
    router.refresh();
  }, [load, router]);

  const close = useCallback(() => closeAccount(), []);

  return (
    <DialogShell
      open={s.open}
      onClose={close}
      labelledBy={titleId}
      overlayClassName="items-stretch sm:items-center"
      className="on-frame flex h-dvh w-full flex-col overflow-hidden bg-frame text-frame-fg shadow-pop sm:h-[min(46rem,calc(100dvh-2rem))] sm:max-w-[62rem] sm:flex-row sm:gap-2.5 sm:rounded-4xl sm:p-2.5"
    >
      {/* Navigation, on the frame like the app's own rail */}
      <aside className="flex shrink-0 flex-col px-3 pb-3 pt-4 sm:w-60 sm:pt-3">
        <div className="flex items-center justify-between gap-3 px-2 sm:pt-2">
          <h2 id={titleId} className="title text-[1.375rem] text-frame-fg">
            Account settings
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="flex size-9 items-center justify-center rounded-full text-frame-fg-2 transition-colors hover:bg-frame-2 hover:text-frame-fg sm:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="mt-4 flex gap-1 overflow-x-auto sm:mt-6 sm:flex-col" aria-label="Account settings">
          {TABS.map((t) => {
            const active = s.tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openAccount(t.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-3 rounded-full px-3.5 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                  active ? "bg-frame-2 font-[550] text-frame-fg" : "text-frame-fg-2 hover:bg-frame-2/60 hover:text-frame-fg",
                )}
              >
                <t.icon className={cn("size-[18px]", active ? "text-frame-accent" : "text-frame-fg-3")} strokeWidth={1.75} />
                {t.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* The page, on a stage */}
      <section ref={stageRef} className="on-stage relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain rounded-t-3xl bg-bg text-fg sm:rounded-3xl">
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 hidden size-9 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg sm:flex"
        >
          <X className="size-4" />
        </button>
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
          ) : s.tab === "profile" ? (
            <>
              <TabHeader title="Profile" description="How the people in your projects see you, and how you sign in." />
              <ProfileSettings name={data.profile.name} email={data.profile.email} image={data.profile.image} hasPassword={data.profile.hasPassword} onChanged={changed} />
            </>
          ) : s.tab === "billing" ? (
            <BillingTab data={data} checkout={s.checkout} cardNotice={s.card} onChanged={changed} />
          ) : (
            <UsageTab data={data} />
          )}
        </div>
      </section>
    </DialogShell>
  );
}

/**
 * Links such as /app?account=billing&checkout=success open the popup, on a
 * full page load or a client-side navigation alike; the parameters are then
 * dropped from the address bar so a reload doesn't open it again.
 */
function AccountDeepLink() {
  const params = useSearchParams();
  const tab = params.get("account");
  const checkout = params.get("checkout");
  const card = params.get("card");
  useEffect(() => {
    // "account" was the Profile tab's name before; old links still work.
    const target: AccountTab | null = tab === "profile" || tab === "account" ? "profile" : tab === "billing" || tab === "usage" ? tab : null;
    if (!target) return;
    const rest = new URLSearchParams(window.location.search);
    for (const key of ["account", "checkout", "card", "plan"]) rest.delete(key);
    window.history.replaceState(null, "", window.location.pathname + (rest.size > 0 ? `?${rest}` : ""));
    openAccount(target, { checkout, card });
  }, [tab, checkout, card]);
  return null;
}

/** The account popup, plus the watcher for `?account=` links (reading search params needs a Suspense boundary). */
export function AccountPopup() {
  return (
    <>
      <Suspense fallback={null}>
        <AccountDeepLink />
      </Suspense>
      <AccountDialog />
    </>
  );
}

function TabHeader({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pr-10">
      <div className="min-w-0">
        <h3 className="title text-[1.75rem] text-fg">{title}</h3>
        <p className="mt-1 text-[15px] text-fg-3">{description}</p>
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
 * Billing, top to bottom: the plan (and a way to change it), what it costs
 * and when the next payment is, the card those payments use, then invoices.
 */
function BillingTab({ data, checkout, cardNotice, onChanged }: { data: Summary; checkout: string | null; cardNotice: string | null; onChanged: () => void }) {
  const router = useRouter();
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

  function changePlan() {
    closeAccount();
    router.push("/app/plans");
  }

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
  let next: { value: string; note: string };
  if (b.plan === "free") next = { value: "None", note: "The Free plan costs nothing." };
  else if (demo) next = { value: "None", note: "Demo billing — nothing is charged." };
  else if (b.cancelScheduled) next = { value: "None", note: `Pro ends on ${periodEnd ?? "the end of this period"}; your account moves to Free then.` };
  else if (b.status === "past_due") next = { value: "Overdue", note: "The last payment failed. Replace the card below to keep Pro." };
  else next = { value: periodEnd ?? "—", note: card ? `Charged to ${brandName(card.brand)} •••• ${card.last4}.` : "Pro renews every month." };

  return (
    <>
      <div className="space-y-3">
        {checkout === "success" && (
          <Notice tone="ok" className="mb-6">
            <strong>Welcome to Pro.</strong> The payment went through and the plan is active.
          </Notice>
        )}
        {checkout === "pending" && <Notice tone="info" className="mb-6">Stripe is still confirming the payment. The plan switches to Pro as soon as it does; open Billing again in a moment.</Notice>}
        {checkout === "invalid" && <Notice tone="danger" className="mb-6">That checkout link doesn&apos;t belong to your account, so nothing changed.</Notice>}
        {checkout === "cancelled" && <Notice tone="neutral" className="mb-6">Checkout cancelled — nothing was charged.</Notice>}
        {cardNotice === "saved" && (
          <Notice tone="ok" className="mb-6">
            <strong>Card saved.</strong> {renewing ? "Pro is charged to it every month from now on." : "It's ready for when you choose Pro."}
          </Notice>
        )}
        {cardNotice === "pending" && <Notice tone="info" className="mb-6">Stripe is still confirming the card. Open Billing again in a moment.</Notice>}
        {cardNotice === "invalid" && <Notice tone="danger" className="mb-6">That card page doesn&apos;t belong to your account, so nothing changed.</Notice>}
        {cardNotice === "cancelled" && <Notice tone="neutral" className="mb-6">No card was added.</Notice>}
        {b.status === "past_due" && b.plan === "pro" && (
          <Notice tone="danger" className="mb-6">
            Your last payment failed. Replace the card to keep Pro.
          </Notice>
        )}
      </div>

      {/* The plan, simply */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 pr-10">
        <div className="min-w-0">
          <p className="text-sm text-fg-3">Your plan</p>
          <h3 className="title mt-0.5 text-[2rem] text-fg">{plan.name} plan</h3>
        </div>
        <Button onClick={changePlan}>Change plan</Button>
      </div>

      <dl className="mt-6 grid gap-3 sm:grid-cols-2">
        <Fact label="Price per month" value={`$${plan.priceMonthly}`} note={b.plan === "pro" ? "Billed monthly, in US dollars." : "No card needed."} />
        <Fact label="Next payment" value={next.value} note={next.note} />
      </dl>

      {/* The card */}
      <section className="mt-10" aria-labelledby="card-heading">
        <div id="card-heading">
          <SectionTitle title="Payment card" description="Pro is paid with this card every month, so there's nothing to do by hand." />
        </div>
        {b.mode !== "stripe" ? (
          <p className="rounded-2xl bg-surface-2/70 px-5 py-4 text-sm leading-relaxed text-fg-3">
            {b.mode === "demo"
              ? "Cards are saved through Stripe. This server runs demo billing, so plans change without a card."
              : "Cards are saved through Stripe, which isn't connected on this server yet."}
          </p>
        ) : card ? (
          <div className="rounded-2xl border border-line bg-surface">
            <div className="flex flex-wrap items-center gap-4 px-5 py-4">
              <CardMark brand={card.brand} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-[550] text-fg">
                  {brandName(card.brand)} •••• {card.last4}
                </div>
                <div className="text-[13px] text-fg-3">
                  Expires {String(card.expMonth).padStart(2, "0")}/{card.expYear}
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={addCard} loading={busy === "card"}>
                  Replace
                </Button>
                {!renewing && !confirmRemove && (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(true)}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
            {confirmRemove && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
                <p className="text-[13px] text-fg-2">Remove this card? You can add one again at any time.</p>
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
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-line-strong px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-fg-3">
                <CreditCard className="size-[18px]" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <div className="text-[15px] font-[550] text-fg">No card saved</div>
                <div className="text-[13px] text-fg-3">{renewing ? "Add one so Pro keeps renewing." : "Save one and switching to Pro takes one click."}</div>
              </div>
            </div>
            <Button onClick={addCard} loading={busy === "card"}>
              Add card
            </Button>
          </div>
        )}
        {b.mode === "stripe" && (
          <p className="mt-3 text-[13px] leading-relaxed text-fg-4">
            The card is entered on Stripe&apos;s secure page and stays with Stripe; Wisp only sees its last four digits.
            {b.testMode && " Test mode: use 4242 4242 4242 4242 with any future date and CVC."}
          </p>
        )}
      </section>

      {invoices.length > 0 && (
        <section className="mt-10" aria-labelledby="invoices-heading">
          <h4 id="invoices-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
            Invoices
          </h4>
          <p className="mt-0.5 text-sm text-fg-3">From Stripe, newest first.</p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[30rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[13px] text-fg-3">
                  <th className="px-5 py-3 font-[550]">Date</th>
                  <th className="px-5 py-3 font-[550]">Number</th>
                  <th className="px-5 py-3 text-right font-[550]">Amount</th>
                  <th className="px-5 py-3 font-[550]">Status</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-3 tabular-nums text-fg-2">{dateFmt.format(new Date(inv.date))}</td>
                    <td className="px-5 py-3 text-fg-2">{inv.number ?? "—"}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-fg">{inv.amount}</td>
                    <td className="px-5 py-3">
                      <Badge tone={inv.status === "paid" ? "ok" : inv.status === "open" ? "warn" : "neutral"} dot>
                        {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {inv.url && (
                        <a href={inv.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-[550] text-brand-text hover:underline">
                          Open <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {b.mode === "off" && (
        <p className="mt-8 text-[13px] leading-relaxed text-fg-3">
          To take payments, add a Stripe test key (<Code>STRIPE_SECRET_KEY=sk_test_…</Code>) to <Code>.env</Code> and restart; nothing is really charged in test mode.
        </p>
      )}
    </>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-4">
      <dt className="text-[13px] text-fg-3">{label}</dt>
      <dd className="mt-1.5 text-[1.75rem] font-light leading-none tracking-[-0.03em] text-fg">{value}</dd>
      <dd className="mt-2 text-[13px] leading-snug text-fg-3">{note}</dd>
    </div>
  );
}

/** A small card face with the brand written on it. */
function CardMark({ brand }: { brand: string }) {
  const label = brand === "visa" ? "VISA" : brand === "mastercard" ? "MC" : brand === "amex" ? "AMEX" : brand.slice(0, 4).toUpperCase();
  return (
    <span className="on-frame flex h-10 w-[3.75rem] shrink-0 items-end justify-end rounded-lg bg-frame px-2 pb-1.5 text-[11px] font-[700] italic tracking-[0.06em] text-frame-fg" aria-hidden>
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
      <TabHeader
        title="Usage"
        description="Everything your projects use, added up, against the limits of your plan."
        action={<Badge tone={plan.id === "pro" ? "brand" : "neutral"}>{plan.name} plan</Badge>}
      />

      <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
        {LIMIT_INFO.map((info) => (
          <Meter
            key={info.key}
            label={info.label}
            hint={info.key === "messagesPerMonth" && nextReset ? `Questions asked in all your projects, playground included. Resets on ${nextReset}.` : info.hint}
            used={data.usage[info.key]}
            limit={plan.limits[info.key]}
          />
        ))}
      </div>

      <section className="mt-12" aria-labelledby="by-project-heading">
        <h4 id="by-project-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
          By project
        </h4>
        <p className="mt-0.5 text-sm text-fg-3">Projects you own. Projects you were invited to use their owner&apos;s plan.</p>
        {data.projects.length === 0 ? (
          <p className="mt-4 rounded-xl bg-surface-2/70 px-4 py-4 text-sm text-fg-3">You don&apos;t own any projects yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[30rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[13px] text-fg-3">
                  <th className="px-5 py-3 font-[550]">Project</th>
                  <th className="px-5 py-3 text-right font-[550]">Messages this month</th>
                  <th className="px-5 py-3 text-right font-[550]">Sources</th>
                  <th className="px-5 py-3 text-right font-[550]">Team</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.projects.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-2.5">
                      <span className="flex min-w-0 items-center gap-2.5 font-[550] text-fg">
                        <ProjectTile name={p.name} image={p.image} color={p.accentColor} className="size-7 rounded-lg text-xs" />
                        <span className="truncate">{p.name}</span>
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-fg-2">{p.messages.toLocaleString("en-US")}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-fg-2">{p.sources.toLocaleString("en-US")}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-fg-2">{p.members === 0 ? "Just you" : `You + ${p.members}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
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
 * How much of a limit is used: the figures, and a thin meter that turns amber
 * at 80% and red when full. A limit the plan doesn't have shows the count and
 * "Unlimited", without a meter.
 */
function Meter({ label, hint, used, limit }: { label: string; hint: string; used: number; limit: Limit }) {
  if (limit === null) {
    return (
      <div>
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-sm font-[550] text-fg">{label}</span>
          <span className="text-sm text-brand-text">Unlimited</span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-[2rem] font-light leading-none tracking-[-0.03em] text-fg">{used.toLocaleString("en-US")}</span>
          <span className="text-sm text-fg-3">no limit</span>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-[repeating-linear-gradient(90deg,var(--color-line)_0_6px,transparent_6px_10px)]" aria-hidden />
        <p className="mt-2 text-[13px] leading-snug text-fg-3">{hint}</p>
      </div>
    );
  }
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const tone = pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warn" : "bg-brand";
  const shown = used > 0 && pct === 0 ? "<1%" : `${pct}%`; // 43 of 10,000 is used, even if it rounds to 0
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-[550] text-fg">{label}</span>
        <span className="text-sm tabular-nums text-fg-3">{shown}</span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className={cn("text-[2rem] font-light leading-none tracking-[-0.03em]", pct >= 100 ? "text-danger-text" : "text-fg")}>{used.toLocaleString("en-US")}</span>
        <span className="text-sm text-fg-3">of {limit.toLocaleString("en-US")}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${Math.max(pct, used > 0 ? 2 : 0)}%` }} />
      </div>
      <p className="mt-2 text-[13px] leading-snug text-fg-3">{hint}</p>
    </div>
  );
}
