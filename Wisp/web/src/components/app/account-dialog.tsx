"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Check, CreditCard, ExternalLink, Gauge, Loader2, UserRound, X, type LucideIcon } from "lucide-react";
import { PasswordSection, ProfileSection } from "@/components/app/account-settings";
import { CLOSED_ACCOUNT, closeAccount, openAccount, readAccount, subscribeAccount, type AccountTab } from "@/components/app/account-store";
import { ProjectTile } from "@/components/app/project-tile";
import { Avatar } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Code, Notice } from "@/components/ui/input";
import { DialogShell } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { projectHome } from "@/lib/links";
import { LIMIT_INFO, PLAN_CATALOG, PLAN_ORDER, priceLabel, type Limits, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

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
  };
  usage: Record<keyof Limits, number>;
  projects: { id: string; slug: string; name: string; accentColor: string; messages: number; sources: number; members: number }[];
};

const TABS: { id: AccountTab; label: string; icon: LucideIcon }[] = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "usage", label: "Usage", icon: Gauge },
];

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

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
 * belongs to the person rather than to a project — Account (picture, name,
 * password), Billing (the plan and payments) and Usage (what all of the
 * person's projects use, against the plan's limits). The page behind is
 * blurred and inert; a click outside or the close button dismisses it.
 *
 * Opened by the profile menu, by `openAccount()`, or by a link with
 * `?account=account|billing|usage` (Stripe sends people back that way).
 */
function AccountDialog() {
  const s = useSyncExternalStore(subscribeAccount, readAccount, () => CLOSED_ACCOUNT);
  const router = useRouter();
  const titleId = useId();
  const [data, setData] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  const stageRef = useRef<HTMLElement>(null);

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

  /** After a change: reload the popup's figures and the page (the plan shows next to the profile). */
  const changed = useCallback(() => {
    void load();
    router.refresh();
  }, [load, router]);

  const close = useCallback(() => closeAccount(), []);
  const goTo = (tab: AccountTab, preselect: PlanId | null = null) => openAccount(tab, { preselect });

  const plan = data ? PLAN_CATALOG[data.billing.plan] : null;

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

        <div className="mt-5 hidden items-center gap-3 px-2 sm:flex">
          {data ? (
            <>
              <Avatar name={data.profile.name} image={data.profile.image} className="size-10" />
              <div className="min-w-0">
                <div className="truncate text-sm font-[600] text-frame-fg">{data.profile.name}</div>
                <div className="truncate text-xs text-frame-fg-3">{plan?.name} plan</div>
              </div>
            </>
          ) : (
            <div className="h-10 w-full animate-pulse rounded-full bg-frame-2" />
          )}
        </div>

        <nav className="mt-4 flex gap-1 overflow-x-auto sm:mt-6 sm:flex-col" aria-label="Account settings">
          {TABS.map((t) => {
            const active = s.tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => goTo(t.id)}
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

        {data && <p className="mt-auto hidden truncate px-2 pb-1 text-xs text-frame-fg-3 sm:block">{data.profile.email}</p>}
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
          ) : s.tab === "account" ? (
            <AccountTab data={data} onChanged={changed} />
          ) : s.tab === "billing" ? (
            <BillingTab data={data} preselect={s.preselect} checkout={s.checkout} onChanged={changed} />
          ) : (
            <UsageTab data={data} onUpgrade={() => goTo("billing", "pro")} onNavigate={close} />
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
  const plan = params.get("plan");
  useEffect(() => {
    if (tab !== "account" && tab !== "billing" && tab !== "usage") return;
    const rest = new URLSearchParams(window.location.search);
    for (const key of ["account", "checkout", "plan"]) rest.delete(key);
    window.history.replaceState(null, "", window.location.pathname + (rest.size > 0 ? `?${rest}` : ""));
    openAccount(tab, { checkout, preselect: plan === "pro" ? "pro" : null });
  }, [tab, checkout, plan]);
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
/* Account                                                             */
/* ------------------------------------------------------------------ */

function AccountTab({ data, onChanged }: { data: Summary; onChanged: () => void }) {
  const p = data.profile;
  return (
    <>
      <TabHeader title="Account" description="Your picture, your name and your password. These follow you into every project." />
      <div className="max-w-xl space-y-10">
        <ProfileSection name={p.name} email={p.email} emailVerified={p.emailVerified} image={p.image} onChanged={onChanged} />
        <PasswordSection email={p.email} hasPassword={p.hasPassword} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Billing                                                             */
/* ------------------------------------------------------------------ */

type InvoiceRow = { id: string; number: string | null; date: string; amount: string; status: string; url: string | null };

function BillingTab({ data, preselect, checkout, onChanged }: { data: Summary; preselect: PlanId | null; checkout: string | null; onChanged: () => void }) {
  const b = data.billing;
  const plan = PLAN_CATALOG[b.plan];
  const periodEnd = b.periodEnd ? dateFmt.format(new Date(b.periodEnd)) : null;
  const [busy, setBusy] = useState<PlanId | "portal" | null>(null);
  const [confirmFree, setConfirmFree] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  let statusLine: string;
  if (b.plan === "free") statusLine = "No subscription — you are not being charged.";
  else if (b.mode === "demo" || b.status === "demo") statusLine = "Demo billing — nothing is charged.";
  else if (b.cancelScheduled) statusLine = `Switches to Free on ${periodEnd ?? "the end of the billing period"}.`;
  else if (b.status === "past_due") statusLine = "Your last payment failed.";
  else statusLine = periodEnd ? `Renews on ${periodEnd}.` : "Subscription active.";

  async function choose(target: PlanId) {
    setBusy(target);
    setError(null);
    try {
      const res = await fetch("/api/billing/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: target }) });
      const out = (await res.json().catch(() => ({}))) as
        | { ok: true; kind: "redirect"; url: string }
        | { ok: true; kind: "changed"; message: string }
        | { ok: false; error: string };
      if (!out.ok) {
        setError(("error" in out && out.error) || `Request failed (${res.status})`);
        return;
      }
      if (out.kind === "redirect") {
        window.location.assign(out.url); // Stripe Checkout
        return;
      }
      toast.success("Plan updated", out.message);
      setConfirmFree(false);
      onChanged();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function openPortal() {
    setBusy("portal");
    const res = await fetch("/api/billing/portal", { method: "POST" });
    const out = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !out.url) {
      toast.error("Could not open the billing portal", out.error);
      setBusy(null);
      return;
    }
    window.location.assign(out.url);
  }

  return (
    <>
      <TabHeader title="Billing" description="Your plan covers every project you own, whoever works in it." />

      <div className="space-y-3">
        {checkout === "success" && (
          <Notice tone="ok">
            <strong>Welcome to Pro.</strong> The payment went through and the plan is active.
          </Notice>
        )}
        {checkout === "pending" && <Notice tone="info">Stripe is still confirming the payment. The plan switches to Pro as soon as it does; open this again in a moment.</Notice>}
        {checkout === "invalid" && <Notice tone="danger">That checkout link doesn&apos;t belong to your account, so nothing changed.</Notice>}
        {checkout === "cancelled" && <Notice tone="neutral">Checkout cancelled — nothing was charged.</Notice>}
        {b.status === "past_due" && (
          <Notice tone="danger">
            Your last payment failed. Update your card under <strong>Invoices &amp; payment</strong> to keep Pro.
          </Notice>
        )}
      </div>

      {/* The current plan, as a ticket on the night frame. */}
      <section className={cn("on-frame rounded-3xl bg-frame p-6 text-frame-fg sm:p-7", checkout && "mt-5")} aria-label="Current plan">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-frame-fg-2">Current plan</p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <span className="text-2xl font-[450] tracking-[-0.02em]">{plan.name}</span>
              {b.cancelScheduled && <span className="rounded-full bg-frame-2 px-2.5 py-[3px] text-xs font-[550] text-frame-human">Ends {periodEnd ?? "soon"}</span>}
            </div>
          </div>
          {b.mode === "stripe" && b.hasCustomer && (
            <Button variant="frame-outline" onClick={openPortal} loading={busy === "portal"}>
              Invoices &amp; payment <ExternalLink className="size-3.5" />
            </Button>
          )}
        </div>
        <div className="mt-6 text-[3rem] font-light leading-none tracking-[-0.035em]">{priceLabel(plan)}</div>
        <p className="mt-3 text-[15px] text-frame-fg-2">{statusLine}</p>
      </section>

      <section className="mt-10" aria-labelledby="plans-heading">
        <h4 id="plans-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
          Plans
        </h4>
        <p className="mt-0.5 text-sm text-fg-3">Limits are for all your projects together. You can switch at any time.</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {PLAN_ORDER.map((id) => {
            const p = PLAN_CATALOG[id];
            const current = b.plan === id;
            const highlighted = preselect === id && !current;
            return (
              <div
                key={id}
                data-plan={id}
                className={cn(
                  "flex flex-col rounded-2xl border-[1.5px] bg-surface p-5",
                  current ? "border-brand" : highlighted ? "border-brand-line ring-4 ring-brand-ring" : "border-line",
                )}
              >
                <div className="flex min-h-6 items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold text-fg">{p.name}</span>
                  {current && <Badge tone="brand">{b.cancelScheduled ? "Until period end" : "Current"}</Badge>}
                </div>
                <div className="mt-3 text-[1.75rem] font-light leading-none tracking-[-0.03em] text-fg">{priceLabel(p)}</div>
                <p className="mt-2 text-[13px] text-fg-3">{p.tagline}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-fg-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand-text" strokeWidth={2.25} /> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  <PlanAction
                    id={id}
                    billing={b}
                    periodEnd={periodEnd}
                    busy={busy}
                    confirmFree={confirmFree}
                    onChoose={choose}
                    onAskFree={() => setConfirmFree(true)}
                    onCancelFree={() => setConfirmFree(false)}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {error && (
          <Notice tone="danger" role="alert" className="mt-4">
            {error}
          </Notice>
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

      <p className="mt-8 text-[13px] leading-relaxed text-fg-3">
        {b.mode === "stripe" &&
          (b.testMode
            ? "Payments run through Stripe in test mode — no real money moves. Use card 4242 4242 4242 4242 with any future date and CVC."
            : "Payments are processed securely by Stripe. Card details never touch this server.")}
        {b.mode === "demo" && "This server runs demo billing (BILLING_DEMO=true): plans switch instantly without payment. Add a Stripe test key to .env to use real Stripe Checkout."}
        {b.mode === "off" && (
          <>
            Payments aren&apos;t connected on this server yet. Add a Stripe test key (<Code>STRIPE_SECRET_KEY=sk_test_…</Code>) to <Code>.env</Code> and restart to
            enable upgrades; nothing is really charged in test mode.
          </>
        )}
      </p>
    </>
  );
}

/** The button under a plan card: what choosing that plan does from where the account is now. */
function PlanAction({
  id,
  billing: b,
  periodEnd,
  busy,
  confirmFree,
  onChoose,
  onAskFree,
  onCancelFree,
}: {
  id: PlanId;
  billing: Summary["billing"];
  periodEnd: string | null;
  busy: PlanId | "portal" | null;
  confirmFree: boolean;
  onChoose: (id: PlanId) => void;
  onAskFree: () => void;
  onCancelFree: () => void;
}) {
  const current = b.plan === id;

  if (id === "pro") {
    if (current && !b.cancelScheduled)
      return (
        <Button variant="outline" className="w-full" disabled>
          Your plan
        </Button>
      );
    if (current && b.cancelScheduled)
      return (
        <Button className="w-full" onClick={() => onChoose("pro")} loading={busy === "pro"}>
          Keep Pro
        </Button>
      );
    return (
      <>
        <Button className="w-full" onClick={() => onChoose("pro")} loading={busy === "pro"} disabled={b.mode === "off"}>
          {b.mode === "stripe" ? "Continue to checkout" : "Upgrade to Pro"}
        </Button>
        {b.mode === "stripe" && b.testMode && <p className="mt-2 text-center text-xs text-fg-3">Test mode: card 4242 4242 4242 4242, nothing is charged.</p>}
        {b.mode === "off" && <p className="mt-2 text-center text-xs text-warn-text">Payments aren&apos;t connected on this server yet.</p>}
      </>
    );
  }

  // Free
  if (current)
    return (
      <Button variant="outline" className="w-full" disabled>
        Your plan
      </Button>
    );
  if (b.cancelScheduled)
    return (
      <Button variant="outline" className="w-full" disabled>
        Starts {periodEnd ?? "at the end of the period"}
      </Button>
    );
  if (!confirmFree)
    return (
      <Button variant="outline" className="w-full" onClick={onAskFree}>
        Switch to Free
      </Button>
    );
  return (
    <div className="space-y-3 rounded-xl bg-surface-2 p-3.5">
      <p className="text-[13px] leading-relaxed text-fg-2">
        {b.mode === "stripe" && b.status !== "demo"
          ? `Pro stays active until ${periodEnd ?? "the end of the billing period"}, then your account moves to Free and is no longer charged.`
          : "Your account moves to Free right away."}{" "}
        Nothing is deleted, but you can&apos;t add more than the Free limits allow.
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={() => onChoose("free")} loading={busy === "free"}>
          Switch to Free
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancelFree} disabled={busy === "free"}>
          Keep Pro
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Usage                                                               */
/* ------------------------------------------------------------------ */

function UsageTab({ data, onUpgrade, onNavigate }: { data: Summary; onUpgrade: () => void; onNavigate: () => void }) {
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
                      <Link href={projectHome(p.slug)} onClick={onNavigate} className="flex min-w-0 items-center gap-2.5 font-[550] text-fg hover:text-brand-text">
                        <ProjectTile name={p.name} color={p.accentColor} className="size-7 rounded-lg text-xs" />
                        <span className="truncate">{p.name}</span>
                      </Link>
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

      <section className="mt-12" aria-labelledby="compare-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 id="compare-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
              What each plan allows
            </h4>
            <p className="mt-0.5 text-sm text-fg-3">For all your projects together.</p>
          </div>
          {plan.id === "free" && (
            <Button onClick={onUpgrade} size="sm">
              Upgrade to Pro
            </Button>
          )}
        </div>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[26rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-fg-3">
                <th className="px-5 py-3 font-[550]">
                  <span className="sr-only">Limit</span>
                </th>
                {PLAN_ORDER.map((id) => (
                  <th key={id} className={cn("px-5 py-3 text-right font-[600]", id === plan.id ? "bg-brand-soft text-brand-text" : "text-fg")}>
                    {PLAN_CATALOG[id].name}
                    {id === plan.id && <span className="ml-1.5 font-normal">(yours)</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {LIMIT_INFO.map((info) => (
                <tr key={info.key}>
                  <td className="px-5 py-2.5 text-fg-2">{info.label.replace(" this month", " per month")}</td>
                  {PLAN_ORDER.map((id) => (
                    <td key={id} className={cn("px-5 py-2.5 text-right tabular-nums", id === plan.id ? "bg-brand-soft/50 font-[550] text-fg" : "text-fg-2")}>
                      {PLAN_CATALOG[id].limits[info.key].toLocaleString("en-US")}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="px-5 py-2.5 text-fg-2">Price</td>
                {PLAN_ORDER.map((id) => (
                  <td key={id} className={cn("px-5 py-2.5 text-right", id === plan.id ? "bg-brand-soft/50 font-[550] text-fg" : "text-fg-2")}>
                    {priceLabel(PLAN_CATALOG[id])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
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

/** How much of a limit is used: the figures, and a thin meter that turns amber at 80% and red when full. */
function Meter({ label, hint, used, limit }: { label: string; hint: string; used: number; limit: number }) {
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
