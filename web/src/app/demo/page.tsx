import { Suspense } from "react";
import Script from "next/script";
import Link from "next/link";
import { ArrowLeft, BookOpen, CreditCard, Plug, ShieldCheck } from "lucide-react";
import { Mark } from "@/components/logo";
import { Notice } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { env } from "@/lib/env";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const topics = [
  { icon: BookOpen, title: "Getting started", text: "Create a project, invite your team, ship your first deploy." },
  { icon: CreditCard, title: "Billing & refunds", text: "Plans, invoices and how refunds work." },
  { icon: ShieldCheck, title: "Account & security", text: "Passwords, single sign-on and data retention." },
  { icon: Plug, title: "Integrations", text: "Connect the tools your team already uses." },
];

/**
 * A stand-in "customer website" that embeds the real widget, so the whole
 * flow can be tried end to end: /demo?key=wsp_pk_...
 *
 * Everything inside .demo-site is styled as somebody else's site (neutral
 * greys, system font); only the bar above it and the widget are Wisp.
 */
export default function DemoPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="on-frame bg-frame text-frame-fg-2">
        <div className="mx-auto flex min-h-11 max-w-4xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-2 text-[13px]">
          <span className="flex items-center gap-2">
            <Mark className="size-4 shrink-0 text-frame-accent" />
            Demo site, not a real company. The chat button in the corner is the real Wisp widget.
          </span>
          <Link href="/app" className="inline-flex items-center gap-1.5 font-[550] text-frame-fg hover:underline hover:underline-offset-4">
            <ArrowLeft className="size-3.5" /> Back to the dashboard
          </Link>
        </div>
      </div>

      <div className="demo-site flex flex-1 flex-col bg-bg text-fg">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-5">
            <span className="flex items-center gap-2.5 font-semibold">
              <span className="size-5 rounded-[5px] bg-fg" /> Acme Cloud
            </span>
            <div className="flex items-center gap-5 text-sm text-fg-3">
              <span className="hidden sm:inline">Product</span>
              <span className="hidden sm:inline">Docs</span>
              <span className="hidden sm:inline">Pricing</span>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-14">
          <h1 className="text-4xl font-semibold tracking-tight">Help center</h1>
          <p className="mt-3 max-w-xl leading-relaxed text-fg-2">
            This page stands in for a customer&apos;s website. The chat bubble in the corner is the real Wisp widget, loaded with one script tag and answering from your
            workspace&apos;s knowledge base.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {topics.map((t) => (
              <div key={t.title} className="rounded-lg border border-line bg-surface p-5">
                <t.icon className="size-5 text-fg-3" strokeWidth={1.75} />
                <h3 className="mt-3 font-medium">{t.title}</h3>
                <p className="mt-1 text-sm text-fg-3">{t.text}</p>
              </div>
            ))}
          </div>
        </main>
      </div>
      <Suspense fallback={null}>
        <WidgetLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WidgetLoader({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const key = typeof sp.key === "string" ? sp.key : "";
  if (!/^wsp_pk_[a-z0-9]+$/.test(key)) {
    return (
      <Notice tone="warn" className="fixed bottom-5 right-5 max-w-xs text-[13px] shadow-pop">
        Add <code className="code-inline">?key=wsp_pk_…</code> to the URL to load the widget here. You&apos;ll find the ready-made link under Settings, in the Website
        widget section.
      </Notice>
    );
  }
  // data-theme="auto" makes the widget follow this page's light/dark mode.
  return <Script src={`${env.appUrl}/widget.js`} data-bot-key={key} data-theme="auto" strategy="afterInteractive" />;
}
