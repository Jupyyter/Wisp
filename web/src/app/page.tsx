import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  Check,
  Code2,
  FileText,
  Gauge,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { buttonClass } from "@/components/ui/button";
import { PLAN_CATALOG } from "@/lib/plans";

const features = [
  {
    icon: FileText,
    title: "Any source, one knowledge base",
    text: "PDFs, web pages, Google Docs or pasted text. A Go worker extracts, chunks and embeds everything into pgvector.",
  },
  {
    icon: BookOpenText,
    title: "Answers with receipts",
    text: "Every reply cites the exact passage it came from, so your customers (and you) can trust it.",
  },
  {
    icon: UserRound,
    title: "Human handoff built in",
    text: "When the bot can't help or the customer asks for a person, the conversation lands in your inbox.",
  },
  {
    icon: Code2,
    title: "One line to embed",
    text: "A single script tag adds the widget to any site. Server-to-server? Use the REST API with an API key.",
  },
  {
    icon: ShieldCheck,
    title: "Tenant isolation by design",
    text: "Workspaces, roles and scoped queries keep every customer's documents strictly separate.",
  },
  {
    icon: Gauge,
    title: "Measured, not guessed",
    text: "Built-in evals score retrieval hit-rate, answer quality and latency so you can tune with confidence.",
  },
];

const steps = [
  { n: "01", title: "Add your docs", text: "Upload PDFs, paste URLs or drop in text. Indexing takes seconds." },
  { n: "02", title: "Test in the playground", text: "Ask questions and inspect which passages were retrieved for each answer." },
  { n: "03", title: "Embed the widget", text: "Copy one script tag into your site. Watch conversations arrive in your inbox." },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-grid relative overflow-hidden">
          <div className="hero-glow pointer-events-none absolute inset-x-0 top-0 h-[520px]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 md:grid-cols-2 md:pt-24">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft px-3 py-1 text-xs font-medium text-brand-text">
                <Sparkles className="size-3.5" /> RAG support bot · Next.js + Go + pgvector
              </span>
              <h1 className="mt-5 text-4xl font-semibold tracking-tight text-fg md:text-[56px] md:leading-[1.05]">
                Support that answers from{" "}
                <span className="bg-gradient-to-r from-brand-600 to-brand-400 bg-clip-text text-transparent dark:from-brand-400 dark:to-[#c4b8ff]">your</span>{" "}
                documentation.
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-fg-2">
                Wisp turns your help center, PDFs and docs into a chatbot that cites its sources, lives on your website, and hands over to a human when it should.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/signup" className={buttonClass({ size: "lg" })}>
                  Create your bot <ArrowRight className="size-4" />
                </Link>
                <Link href="/docs" className={buttonClass({ size: "lg", variant: "outline" })}>
                  Read the API docs
                </Link>
              </div>
              <p className="mt-4 text-xs text-fg-3">Free plan · no credit card · runs locally with Docker</p>
            </div>

            <ChatPreview />
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-fg">Up and running in three steps</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
                <div className="font-mono text-xs font-semibold text-brand-text">{s.n}</div>
                <h3 className="mt-3 text-lg font-semibold text-fg">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-2">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight text-fg">Everything a support bot needs to be trusted</h2>
              <p className="mt-3 text-fg-2">
                Not a chat demo: a multi-tenant product with ingestion jobs, retrieval you can inspect, an agent inbox, billing and an API.
              </p>
            </div>
            <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <div key={f.title}>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                    <f.icon className="size-5" />
                  </div>
                  <h3 className="mt-4 font-semibold text-fg">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-fg-2">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-fg">Simple pricing</h2>
          <p className="mt-2 text-center text-fg-2">Start free. Switch plans any time from the Billing page.</p>
          <div className="mx-auto mt-10 grid max-w-3xl gap-5 md:grid-cols-2">
            <PlanCard plan="free" href="/signup" cta="Start free" />
            <PlanCard plan="pro" href="/signup?plan=pro" cta="Choose Pro" highlighted />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function PlanCard({ plan, href, cta, highlighted }: { plan: "free" | "pro"; href: string; cta: string; highlighted?: boolean }) {
  const p = PLAN_CATALOG[plan];
  return (
    <div
      className={
        highlighted
          ? "relative rounded-2xl border border-brand-line bg-surface p-7 shadow-glow"
          : "rounded-2xl border border-line bg-surface p-7 shadow-soft"
      }
    >
      {highlighted && (
        <span className="absolute -top-3 left-6 rounded-full bg-brand px-3 py-1 text-xs font-medium text-brand-fg">Popular</span>
      )}
      <div className={highlighted ? "text-sm font-medium text-brand-text" : "text-sm font-medium text-fg-3"}>{p.name}</div>
      <div className="mt-2 flex items-baseline gap-1 text-4xl font-semibold text-fg">
        ${p.priceMonthly}
        {p.priceMonthly > 0 && <span className="text-base font-normal text-fg-3">/mo</span>}
      </div>
      <ul className="mt-6 space-y-2.5 text-sm text-fg-2">
        {p.features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-ok" /> {f}
          </li>
        ))}
      </ul>
      <Link href={href} className={buttonClass({ variant: highlighted ? "primary" : "outline", className: "mt-7 w-full" })}>
        {cta}
      </Link>
    </div>
  );
}

function ChatPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-glow">
        <div className="flex items-center gap-3 bg-gradient-to-r from-brand-600 to-brand-500 px-4 py-3 text-white">
          <span className="flex size-8 items-center justify-center rounded-full bg-white/20">
            <MessageSquareText className="size-4" />
          </span>
          <div>
            <div className="text-sm font-semibold">Acme Assistant</div>
            <div className="text-[11px] text-white/80">Typically replies instantly</div>
          </div>
        </div>
        <div className="space-y-3 bg-bg/60 px-4 py-4 text-sm">
          <Bubble side="left">Hi! Ask me anything about Acme.</Bubble>
          <Bubble side="right">Can I get a refund after 20 days?</Bubble>
          <Bubble side="left">
            Refunds are available within <strong>30 days</strong> of purchase for annual plans, and within 14 days for monthly plans{" "}
            <span className="font-semibold text-brand-text">[1]</span>.
            <div className="mt-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-[11px] text-fg-3">
              <span className="font-medium text-fg-2">Source:</span> refund-policy.pdf · page 2 · 0.91
            </div>
          </Bubble>
          <Bubble side="right">Can I talk to a person?</Bubble>
          <Bubble side="left">Of course — connecting you with the team now. They&apos;ll reply right here.</Bubble>
        </div>
        <div className="border-t border-line bg-surface px-4 py-3">
          <div className="flex h-10 items-center rounded-xl border border-line bg-surface-2 px-3 text-sm text-fg-4">Write a message…</div>
        </div>
      </div>
    </div>
  );
}

function Bubble({ side, children }: { side: "left" | "right"; children: React.ReactNode }) {
  return (
    <div className={side === "right" ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          side === "right"
            ? "max-w-[80%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-brand-fg"
            : "max-w-[85%] rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-2 text-fg"
        }
      >
        {children}
      </div>
    </div>
  );
}
