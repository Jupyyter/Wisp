import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, CreditCard, Plug, ShieldCheck } from "lucide-react";
import { DemoWidget } from "@/components/demo-widget";
import { Mark } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { env } from "@/lib/env";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const topics = [
  { icon: BookOpen, title: "Getting started", text: "Set up your first app, invite your team and deploy." },
  { icon: CreditCard, title: "Billing & refunds", text: "Plans, invoices and how refunds work." },
  { icon: ShieldCheck, title: "Account & security", text: "Passwords, single sign-on and data retention." },
  { icon: Plug, title: "Integrations", text: "Connect the tools your team already uses." },
];

/**
 * A stand-in "customer website" that embeds the real widget, so the whole
 * flow can be tried end to end: /demo?key=wsp_pk_...
 *
 * Everything inside .demo-site is styled as somebody else's site (neutral
 * greys, system font); only the note in the corner and the chat are Wisp.
 */
export default function DemoPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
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
          <p className="mt-3 max-w-xl leading-relaxed text-fg-2">Browse a topic, or ask in the chat.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {topics.map((t) => (
              <div key={t.title} className="rounded-lg border border-line bg-surface p-5">
                <t.icon className="size-5 text-fg-3" strokeWidth={1.75} />
                <h2 className="mt-3 font-medium">{t.title}</h2>
                <p className="mt-1 text-sm text-fg-3">{t.text}</p>
              </div>
            ))}
          </div>
        </main>
      </div>
      <aside
        className="on-frame wallpaper fixed bottom-4 left-4 z-40 max-w-[calc(100vw-7.5rem)] rounded-3xl bg-frame p-4 text-frame-fg shadow-pop sm:bottom-5 sm:left-5 sm:max-w-[19rem]"
        aria-label="About this page"
      >
        <p className="flex items-start gap-3 text-[15px] leading-snug">
          <Mark className="mt-0.5 size-6 shrink-0" />
          This is a made-up customer&apos;s website. The chat in the corner is your real chatbot.
        </p>
        <Link href="/app?to=widget" className={buttonClass({ variant: "light", size: "sm", className: "mt-3.5 w-full" })}>
          <ArrowLeft className="size-4" strokeWidth={2.25} /> Back to the dashboard
        </Link>
      </aside>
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
      <aside aria-label="No chatbot on this page" className="fixed right-4 top-20 z-40 max-w-xs sm:right-5">
        <Notice tone="warn" className="shadow-pop">
          Add <code className="code-inline">?key=wsp_pk_…</code> to the URL to load the widget here. You&apos;ll find the ready-made link on your
          chatbot&apos;s Widget page.
        </Notice>
      </aside>
    );
  }
  return <DemoWidget src={`${env.appUrl}/widget.js`} botKey={key} />;
}
