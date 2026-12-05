import Link from "next/link";
import { and, count, eq, sum } from "drizzle-orm";
import { ArrowRight, BookOpenText, CheckCircle2, Circle, Headset, Layers, MessageSquareText } from "lucide-react";
import { Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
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
  const waiting = Number(handoffs.n);

  return (
    <>
      <PageHeader title={`Welcome to ${workspace.name}`} description="Here's how your assistant is doing." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sources indexed" value={`${sourcesReady.n} / ${sourcesAll.n}`} icon={<BookOpenText className="size-4" />} href="/app/sources" />
        <Stat label="Chunks in vector store" value={String(chunks.n ?? 0)} icon={<Layers className="size-4" />} href="/app/sources" />
        <Stat label="Conversations" value={String(convos.n)} icon={<MessageSquareText className="size-4" />} href="/app/conversations" />
        <Stat
          label="Waiting for a human"
          value={String(waiting)}
          icon={<Headset className="size-4" />}
          href="/app/conversations?status=handoff"
          highlight={waiting > 0}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Getting started" description="Three steps to a live support bot." />
          <CardBody className="divide-y divide-line p-0">
            {steps.map((s) => (
              <Link key={s.title} href={s.href} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2">
                {s.done ? <CheckCircle2 className="size-5 shrink-0 text-ok" /> : <Circle className="size-5 shrink-0 text-fg-4" />}
                <div className="min-w-0 flex-1">
                  <div className={cn("text-sm font-medium", s.done ? "text-fg-3 line-through" : "text-fg")}>{s.title}</div>
                  <div className="text-xs text-fg-3">{s.text}</div>
                </div>
                <ArrowRight className="size-4 text-fg-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Embed snippet" description="Paste before the closing body tag of any page." />
          <CardBody>
            <CodeBlock code={embedSnippet(env.appUrl, bot.publicKey)} language="html" />
            <p className="mt-3 text-xs text-fg-3">
              Try it on the{" "}
              <Link href={`/demo?key=${bot.publicKey}`} className="font-medium text-brand-text hover:underline">
                demo page
              </Link>
              .
            </p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, icon, href, highlight }: { label: string; value: string; icon: React.ReactNode; href: string; highlight?: boolean }) {
  return (
    <Link href={href} className="block">
      <Card className={cn("p-5 transition-colors hover:border-line-strong", highlight && "border-warn-line")}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-fg-3">{label}</span>
          <span className={highlight ? "text-warn" : "text-fg-4"}>{icon}</span>
        </div>
        <div className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-fg">{value}</div>
      </Card>
    </Link>
  );
}
