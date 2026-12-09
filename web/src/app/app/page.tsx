import Link from "next/link";
import { and, count, eq, sum } from "drizzle-orm";
import { Check, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Knot } from "@/components/ui/knot";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { requireContext } from "@/lib/session";
import { embedSnippet } from "@/lib/snippet";
import { cn } from "@/lib/utils";

export default async function OverviewPage() {
  const { workspace, bot } = await requireContext();
  const ws = workspace.id;

  const [[sourcesReady], [sourcesAll], [chunks], [convos], [widgetConvos], [handoffs]] = await Promise.all([
    db.select({ n: count() }).from(schema.sources).where(and(eq(schema.sources.workspaceId, ws), eq(schema.sources.status, "ready"))),
    db.select({ n: count() }).from(schema.sources).where(eq(schema.sources.workspaceId, ws)),
    db.select({ n: sum(schema.sources.chunkCount) }).from(schema.sources).where(eq(schema.sources.workspaceId, ws)),
    db.select({ n: count() }).from(schema.conversations).where(eq(schema.conversations.workspaceId, ws)),
    db.select({ n: count() }).from(schema.conversations).where(and(eq(schema.conversations.workspaceId, ws), eq(schema.conversations.channel, "widget"))),
    db.select({ n: count() }).from(schema.conversations).where(and(eq(schema.conversations.workspaceId, ws), eq(schema.conversations.status, "handoff"))),
  ]);

  const steps = [
    { done: Number(sourcesAll.n) > 0, title: "Add your first source", text: "Upload PDFs, paste URLs or some text.", href: "/app/sources" },
    { done: Number(convos.n) > 0, title: "Ask a question in the playground", text: "See which passages the bot retrieves and cites.", href: "/app/playground" },
    { done: Number(widgetConvos.n) > 0, title: "Embed the widget on your site", text: "One script tag. Conversations show up in your inbox.", href: `/demo?key=${bot.publicKey}` },
  ];
  const stepsDone = steps.filter((s) => s.done).length;
  const waiting = Number(handoffs.n);

  return (
    <>
      <PageHeader title={`Welcome to ${workspace.name}`} description="Here's how your assistant is doing." />

      {/* Four figures on one line, separated by hairlines rather than boxed one by one. */}
      <dl className="grid grid-cols-2 border-y border-line lg:grid-cols-4">
        <Figure label="Sources indexed" value={`${sourcesReady.n} / ${sourcesAll.n}`} href="/app/sources" className="border-b border-line lg:border-b-0" flush />
        <Figure label="Chunks in vector store" value={String(chunks.n ?? 0)} href="/app/sources" className="border-b border-l border-line lg:border-b-0" />
        <Figure label="Conversations" value={String(convos.n)} href="/app/conversations" className="lg:border-l lg:border-line" flush="phone" />
        <Figure label="Waiting for a human" value={String(waiting)} href="/app/conversations?status=handoff" human={waiting > 0} className="border-l border-line" />
      </dl>

      <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-12">
        <section className="min-w-0 lg:col-span-7">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">Getting started</h2>
          <p className="mt-0.5 text-sm text-fg-3">
            {stepsDone === steps.length ? "All three steps are done. Your bot is live." : `Three steps to a live support bot. ${stepsDone} of ${steps.length} done.`}
          </p>
          <ol className="thread mt-6">
            {steps.map((s, i) => (
              <li key={s.title} className={cn(s.done && "held-bot", !s.done && i > 0 && steps[i - 1].done && "[--in:var(--brand)]")}>
                <Knot tone="brand" filled={s.done} className={cn("knot", !s.done && "bg-bg")}>
                  {s.done ? <Check className="size-3" strokeWidth={3} aria-label="Done" /> : i + 1}
                </Knot>
                <Link href={s.href} className="group -my-1.5 -ml-2 flex items-center gap-4 rounded-xl px-2 py-1.5 transition-colors hover:bg-surface-2">
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[15px] font-[550]", s.done ? "text-fg-3" : "text-fg")}>{s.title}</span>
                    <span className="block text-sm text-fg-3">{s.text}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-fg-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="min-w-0 lg:col-span-5">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">Embed snippet</h2>
          <p className="mt-0.5 text-sm text-fg-3">Paste before the closing body tag of any page.</p>
          <CodeBlock className="mt-5" code={embedSnippet(env.appUrl, bot.publicKey)} language="html" />
          <p className="mt-3 text-sm text-fg-3">
            Try it on the{" "}
            <Link href={`/demo?key=${bot.publicKey}`} className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
              demo page
            </Link>
            .
          </p>
        </section>
      </div>
    </>
  );
}

/** One headline number. `flush` keeps the first column of a row aligned with the page's left edge. */
function Figure({
  label,
  value,
  href,
  human,
  flush,
  className,
}: {
  label: string;
  value: string;
  href: string;
  human?: boolean;
  flush?: boolean | "phone";
  className?: string;
}) {
  return (
    <div className={className}>
      <Link
        href={href}
        className={cn(
          "flex h-full flex-col gap-3 rounded-xl py-6 pr-4 transition-colors hover:bg-surface-2/70",
          flush === true ? "pl-1" : flush === "phone" ? "pl-1 lg:pl-6" : "pl-5 lg:pl-6",
        )}
      >
        <dt className={cn("flex items-center gap-2 text-sm", human ? "font-[550] text-human-text" : "text-fg-3")}>
          {human && <span className="size-2 rounded-full bg-human" aria-hidden />}
          {label}
        </dt>
        <dd className={cn("text-[2.75rem] font-light leading-none tracking-[-0.03em] tabular-nums", human ? "text-human-text" : "text-fg")}>{value}</dd>
      </Link>
    </div>
  );
}
