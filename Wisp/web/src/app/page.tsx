import Link from "next/link";
import { ArrowUp, Check, FileText, Globe, Headset, TextQuote, UserRound } from "lucide-react";
import { Mark } from "@/components/logo";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Knot } from "@/components/ui/knot";
import { ThreadLink } from "@/components/ui/thread";
import { PLAN_CATALOG } from "@/lib/plans";
import { cn } from "@/lib/utils";

const steps = [
  { title: "Add your docs", text: "Upload PDFs, paste URLs or drop in text. Indexing takes seconds." },
  { title: "Test in the playground", text: "Ask questions and inspect which passages were retrieved for each answer." },
  { title: "Embed the widget", text: "Copy one script tag into your site. Watch conversations arrive in your inbox." },
];

const more = [
  {
    title: "Answers with receipts",
    text: "Every reply cites the exact passage it came from, so your customers (and you) can trust it.",
  },
  {
    title: "Tenant isolation by design",
    text: "Projects, roles and scoped queries keep every customer's documents strictly separate.",
  },
  {
    title: "Measured, not guessed",
    text: "Built-in evals score retrieval hit-rate, answer quality and latency so you can tune with confidence.",
  },
];

const underlined = "underline decoration-1 underline-offset-[5px] transition-colors";

export default function LandingPage() {
  return (
    <div className="flex min-h-full flex-col bg-frame">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero: the product's one promise, shown rather than described. */}
        <section className="on-frame text-frame-fg">
          <div className="mx-auto grid max-w-6xl items-center gap-x-10 gap-y-14 px-5 pb-24 pt-12 md:pt-16 lg:grid-cols-12 lg:pb-28">
            <div className="lg:col-span-5">
              <h1 className="display text-[clamp(2.75rem,5.6vw,4.5rem)]">Every answer shows its source.</h1>
              <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-frame-fg-2">
                Wisp turns your help center, PDFs and docs into a support chatbot for your website. It answers only from what you have written, points to the passage,
                and hands over to a person when it should.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href="/signup" className={buttonClass({ size: "lg", variant: "inverse" })}>
                  Create your bot
                </Link>
                <Link href="/docs" className={cn(underlined, "text-[15px] font-[550] text-frame-fg decoration-frame-fg-3 hover:decoration-frame-fg")}>
                  Read the API docs
                </Link>
              </div>
              <p className="mt-6 text-sm text-frame-fg-3">Free plan, no credit card. Runs locally with Docker.</p>
            </div>

            <HeroScene />
          </div>
        </section>

        {/* How it works: a real sequence, so it is drawn as one thread with three knots. */}
        <section id="how" className="scroll-mt-16 rounded-t-4xl bg-bg">
          <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
            <h2 className="title max-w-xl text-[clamp(1.875rem,3.4vw,2.75rem)] text-fg">Up and running in three steps</h2>
            <ol className="mt-12 grid gap-y-10 md:grid-cols-3 md:gap-x-10">
              {steps.map((s, i) => (
                <li key={s.title} className="relative pl-11 md:pl-0">
                  {/* the thread between this knot and the next: down the side on phones, across on wider screens */}
                  {i < steps.length - 1 && (
                    <>
                      <span className="absolute left-[0.65rem] top-[1.375rem] h-[calc(100%+2.5rem-1.375rem)] w-[1.5px] bg-brand md:hidden" aria-hidden />
                      <span className="absolute left-[1.375rem] top-[0.65rem] hidden h-[1.5px] w-[calc(100%+2.5rem-1.375rem)] bg-brand md:block" aria-hidden />
                    </>
                  )}
                  <Knot tone="brand" filled={i === 0} className={cn("absolute left-0 top-0 md:relative", i !== 0 && "bg-bg")}>
                    {i + 1}
                  </Knot>
                  <h3 className="text-xl font-[550] leading-snug tracking-[-0.01em] text-fg md:mt-5">{s.title}</h3>
                  <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-fg-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
            <div className="max-w-2xl">
              <h2 className="title text-[clamp(1.875rem,3.4vw,2.75rem)] text-fg">Everything a support bot needs to be trusted</h2>
              <p className="mt-4 text-lg leading-relaxed text-fg-2">
                Not a chat demo: a multi-tenant product with ingestion jobs, retrieval you can inspect, an agent inbox, billing and an API.
              </p>
            </div>

            <div className="mt-14 grid gap-6 lg:grid-cols-12">
              {/* Handoff, shown the way the inbox shows it: the thread changes colour where a person takes over. */}
              <article className="rounded-3xl bg-bg p-7 sm:p-9 lg:col-span-7">
                <h3 className="text-xl font-[550] tracking-[-0.01em] text-fg">Human handoff built in</h3>
                <p className="mt-2 max-w-md text-[15px] leading-relaxed text-fg-2">
                  When the bot can&apos;t help or the customer asks for a person, the conversation lands in your inbox.
                </p>
                <ol className="thread mt-8">
                  <li className="held-bot">
                    <Knot tone="neutral" className="knot bg-bg">
                      <UserRound className="size-3" strokeWidth={2.25} />
                    </Knot>
                    <HandoffLine who="Customer" tone="customer">
                      I was charged twice this month. Can you fix that?
                    </HandoffLine>
                  </li>
                  <li className="held-bot [--out:var(--human)]">
                    <Knot tone="brand" filled className="knot">
                      <Mark className="size-3.5" />
                    </Knot>
                    <HandoffLine who="Assistant" tone="bot">
                      I&apos;ve asked a teammate to join. They&apos;ll reply right here.
                    </HandoffLine>
                  </li>
                  <li className="held-human">
                    <Knot tone="human" filled className="knot">
                      <Headset className="size-3" strokeWidth={2.25} />
                    </Knot>
                    <HandoffLine who="Team member" tone="human">
                      Hi, Ana here. I can see both charges and I&apos;ve refunded the second one.
                    </HandoffLine>
                  </li>
                </ol>
              </article>

              <article className="rounded-3xl bg-bg p-7 sm:p-9 lg:col-span-5">
                <h3 className="text-xl font-[550] tracking-[-0.01em] text-fg">Any source, one knowledge base</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-fg-2">
                  PDFs, web pages, Google Docs or pasted text. A Go worker extracts, chunks and embeds everything into pgvector.
                </p>
                <ul className="mt-8 divide-y divide-line border-y border-line text-sm">
                  {[
                    { icon: FileText, name: "refund-policy.pdf", state: "ready" },
                    { icon: Globe, name: "docs.acme.example/faq", state: "ready" },
                    { icon: FileText, name: "onboarding-guide.pdf", state: "ready" },
                    { icon: TextQuote, name: "Holiday support hours", state: "indexing" },
                  ].map((s) => (
                    <li key={s.name} className="flex items-center gap-3 py-3">
                      <s.icon className="size-4 shrink-0 text-fg-3" strokeWidth={1.75} aria-hidden />
                      <span className="min-w-0 flex-1 truncate font-[550] text-fg">{s.name}</span>
                      {s.state === "ready" ? (
                        <Badge tone="ok" dot>
                          Ready
                        </Badge>
                      ) : (
                        <Badge tone="info" dot pulse>
                          Indexing
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="grid items-center gap-x-10 gap-y-6 rounded-3xl bg-bg p-7 sm:p-9 lg:col-span-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <h3 className="text-xl font-[550] tracking-[-0.01em] text-fg">One line to embed</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-fg-2">
                    A single script tag adds the widget to any site. Server-to-server? Use the REST API with an API key.
                  </p>
                </div>
                <CodeBlock className="lg:col-span-7" language="html" code={'<script src="https://your-wisp.app/widget.js" data-bot-key="wsp_pk_…" async></script>'} />
              </article>
            </div>

            <div className="mt-14 grid gap-x-10 gap-y-8 md:grid-cols-3">
              {more.map((f) => (
                <div key={f.title} className="border-t border-line-strong pt-5">
                  <h3 className="text-lg font-[550] tracking-[-0.01em] text-fg">{f.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-fg-2">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 rounded-b-4xl bg-bg">
          <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
            <h2 className="title text-[clamp(1.875rem,3.4vw,2.75rem)] text-fg">Simple pricing</h2>
            <p className="mt-3 text-lg text-fg-2">One plan per account, shared by all your projects. Start free, switch any time.</p>
            <div className="mt-10 grid max-w-4xl gap-5 md:grid-cols-2">
              <PlanCard plan="free" href="/signup" cta="Start free" />
              <PlanCard plan="pro" href="/signup?plan=pro" cta="Choose Pro" highlighted />
            </div>
          </div>
        </section>

        {/* Closing call, back on the frame so it runs into the footer. */}
        <section className="on-frame text-frame-fg">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-end md:py-20">
            <h2 className="display max-w-2xl text-[clamp(2.25rem,4.6vw,3.75rem)]">Put your documentation in front of your customers.</h2>
            <Link href="/signup" className={buttonClass({ size: "lg", variant: "inverse" })}>
              Create your bot
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function HandoffLine({ who, tone, children }: { who: string; tone: "customer" | "bot" | "human"; children: React.ReactNode }) {
  return (
    <>
      <div className={cn("mb-1.5 text-[13px] font-semibold", tone === "human" ? "text-human-text" : tone === "bot" ? "text-brand-text" : "text-fg")}>{who}</div>
      <div className={cn("w-fit rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed text-fg", tone === "human" ? "bg-human-soft" : tone === "bot" ? "bg-brand-soft" : "bg-surface")}>
        {children}
      </div>
    </>
  );
}

function PlanCard({ plan, href, cta, highlighted }: { plan: "free" | "pro"; href: string; cta: string; highlighted?: boolean }) {
  const p = PLAN_CATALOG[plan];
  return (
    <div className={cn("flex flex-col rounded-3xl p-8", highlighted ? "on-frame bg-frame text-frame-fg" : "border border-line bg-surface text-fg")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-[550]">{p.name}</h3>
        {highlighted && <span className="rounded-full bg-frame-2 px-3 py-1 text-xs font-[550] text-frame-accent">Popular</span>}
      </div>
      <div className="mt-5 flex items-baseline gap-1.5">
        <span className="text-[3.5rem] font-light leading-none tracking-[-0.035em] tabular-nums">${p.priceMonthly}</span>
        {p.priceMonthly > 0 && <span className={cn("text-base", highlighted ? "text-frame-fg-2" : "text-fg-3")}>/mo</span>}
      </div>
      <p className={cn("mt-3 text-[15px]", highlighted ? "text-frame-fg-2" : "text-fg-3")}>{p.tagline}</p>
      <ul className={cn("mt-7 flex-1 space-y-3 border-t pt-6 text-[15px]", highlighted ? "border-frame-line text-frame-fg-2" : "border-line text-fg-2")}>
        {p.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5">
            <Check className={cn("mt-1 size-4 shrink-0", highlighted ? "text-frame-accent" : "text-brand-text")} strokeWidth={2.25} aria-hidden /> {f}
          </li>
        ))}
      </ul>
      <Link href={href} className={buttonClass({ variant: highlighted ? "inverse" : "outline", size: "lg", className: "mt-8 w-full" })}>
        {cta}
      </Link>
    </div>
  );
}

/**
 * The opening scene. A customer asks, the assistant answers, and a thread is
 * drawn from the answer to the sentence in the document it came from.
 * Plays once on load; with reduced motion everything is simply there.
 */
function HeroScene() {
  return (
    <div className="relative mx-auto grid w-full max-w-[26rem] gap-y-10 sm:max-w-none sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:items-center sm:gap-x-20 lg:col-span-7">
      <ThreadLink from='[data-scene="answer"]' to='[data-scene="passage"]' animate delay={1.9} className="hidden text-frame-accent sm:block" />
      <ThreadLink from='[data-scene="answer-below"]' to='[data-scene="passage-above"]' animate delay={1.9} className="text-frame-accent sm:hidden" />

      {/* The widget, as a visitor sees it */}
      <div className="on-stage relative rounded-3xl bg-surface text-fg sm:translate-y-6">
        <div className="flex items-center gap-3 rounded-t-3xl bg-brand-500 px-4 py-3.5 text-white">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/20">
            <Mark className="size-5" />
          </span>
          <div>
            <div className="text-[15px] font-semibold leading-tight">Acme Assistant</div>
            <div className="text-xs text-white/80">Online</div>
          </div>
        </div>
        <div className="space-y-3 px-4 py-4 text-sm">
          <div className="scene-step flex justify-end" style={{ "--at": "0.35s" } as React.CSSProperties}>
            <div className="rounded-3xl rounded-br-lg bg-brand-500 px-3.5 py-2 text-white">Can I get a refund after 20 days?</div>
          </div>
          <div className="scene-step w-fit max-w-[94%]" style={{ "--at": "1.05s" } as React.CSSProperties}>
            <div className="rounded-3xl rounded-bl-lg bg-surface-2 px-3.5 py-2.5 leading-relaxed">
              Annual plans can be refunded in full within <strong className="font-[650]">30 days</strong> of purchase{" "}
              <span className="cite">
                <i>[</i>1<i>]</i>
              </span>
              . Monthly plans within 14 days.
            </div>
            <div className="mt-2 flex items-center gap-1.5 pl-1 text-[13px] text-fg-2">
              <Knot tone="brand" filled className="size-5 text-[10px]">
                1
              </Knot>
              refund-policy.pdf, p. 2
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-line px-3 py-3">
          <div className="flex h-10 flex-1 items-center rounded-full border border-line-strong px-4 text-sm text-fg-4">Write a message…</div>
          <span className="flex size-10 items-center justify-center rounded-full bg-brand-500 text-white">
            <ArrowUp className="size-5" />
          </span>
        </div>
        {/* where the thread leaves the widget */}
        <span data-scene="answer" className="absolute -right-1.5 top-[57%] hidden size-3 rounded-full border-[1.5px] border-frame-accent bg-frame sm:block" aria-hidden />
        <span data-scene="answer-below" className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border-[1.5px] border-frame-accent bg-frame sm:hidden" aria-hidden />
      </div>

      {/* The page it was answered from, on top of the rest of the file */}
      <div className="relative isolate sm:-translate-y-6">
        <span className="absolute inset-0 -z-10 translate-x-2.5 translate-y-2.5 rotate-[2.5deg] rounded-2xl bg-frame-3" aria-hidden />
        <figure className="on-stage relative rounded-2xl bg-surface px-6 pb-7 pt-5 text-fg">
          <figcaption className="flex items-center justify-between gap-3 border-b border-line pb-3 text-[13px] text-fg-3">
            <span className="flex min-w-0 items-center gap-2 font-[550] text-fg-2">
              <FileText className="size-4 shrink-0" strokeWidth={1.75} aria-hidden /> <span className="truncate">refund-policy.pdf</span>
            </span>
            <span className="shrink-0">page 2</span>
          </figcaption>
          <div className="passage mt-4 space-y-3 text-[0.9375rem]">
            <p className="font-semibold">Refund policy</p>
            <p className="relative">
              <span className="mark-sweep" style={{ "--at": "2.75s" } as React.CSSProperties}>
                Annual plans can be refunded in full within 30 days of purchase.
              </span>{" "}
              Monthly plans can be refunded within 14 days.
              {/* where the thread arrives */}
              <span data-scene="passage" className="absolute -left-[30px] top-5 hidden size-3 rounded-full border-[1.5px] border-frame-accent bg-frame sm:block" aria-hidden />
            </p>
            <p className="text-fg-3">Refunds are issued to the original payment method and usually appear within 5 to 7 business days.</p>
          </div>
          <span data-scene="passage-above" className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border-[1.5px] border-frame-accent bg-frame sm:hidden" aria-hidden />
        </figure>
      </div>
    </div>
  );
}
