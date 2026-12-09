import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ApiKeys } from "@/components/app/api-keys";
import { BotSettingsForm } from "@/components/app/bot-settings-form";
import { Badge, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Code, Notice } from "@/components/ui/input";
import { billingMode } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { configSummary, configWarnings, env } from "@/lib/env";
import { requireContext } from "@/lib/session";
import { embedSnippet } from "@/lib/snippet";

export default async function SettingsPage() {
  const { workspace, bot } = await requireContext();
  const keys = await db.query.apiKeys.findMany({
    where: eq(schema.apiKeys.workspaceId, workspace.id),
    orderBy: [desc(schema.apiKeys.createdAt)],
  });

  const config = configSummary();
  const warnings = configWarnings();
  const curl = `curl -N ${env.appUrl}/api/v1/chat \\
  -H "Authorization: Bearer wsp_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"message":"What is your refund policy?"}'`;

  return (
    <>
      <PageHeader title="Settings" description="Configure the assistant, embed it, and manage API access." />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <Card>
            <CardHeader title="Assistant" description="Name, greeting and the instructions the model follows." />
            <CardBody>
              <BotSettingsForm
                bot={{
                  name: bot.name,
                  greeting: bot.greeting,
                  systemPrompt: bot.systemPrompt,
                  accentColor: bot.accentColor,
                  allowedOrigins: bot.allowedOrigins,
                  handoffEnabled: bot.handoffEnabled,
                }}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="API keys" description="For server-to-server access to the chat API. Keys are stored hashed; you see each one once." />
            <CardBody>
              <ApiKeys
                keys={keys.map((k) => ({
                  id: k.id,
                  name: k.name,
                  prefix: k.prefix,
                  createdAt: k.createdAt.toISOString(),
                  lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
                }))}
              />
            </CardBody>
          </Card>
        </div>

        <div className="min-w-0 space-y-10 lg:col-span-5 lg:pt-1">
          <section>
            <SideHeading title="Website widget" description="Paste before the closing body tag." />
            <CodeBlock className="mt-4" code={embedSnippet(env.appUrl, bot.publicKey)} language="html" />
            <p className="mt-3 text-[13px] leading-relaxed text-fg-3">
              The key in the snippet is public: it can only chat with this bot, never read your data.{" "}
              <Link href={`/demo?key=${bot.publicKey}`} className={linkClass}>
                Open the demo page
              </Link>
            </p>
          </section>

          <section>
            <SideHeading title="REST API" description="The same streaming protocol the widget uses." />
            <CodeBlock className="mt-4" code={curl} language="bash" title="cURL" />
            <p className="mt-3 text-[13px] leading-relaxed text-fg-3">
              The response is an event stream (<Code>meta</Code>, <Code>citations</Code>, <Code>delta</Code>, <Code>handoff</Code>, <Code>done</Code>). Full reference in
              the{" "}
              <Link href="/docs" className={linkClass}>
                API docs
              </Link>
              .
            </p>
          </section>

          <section>
            <SideHeading
              title="Server configuration"
              description="Read from the .env file when the server starts."
              action={
                <Badge tone={config.aiProvider === "mock" ? "warn" : "ok"} dot>
                  {config.aiProvider === "mock" ? "Mock AI" : "Live AI"}
                </Badge>
              }
            />
            <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
              <Row label="Chat provider" value={config.aiProvider} />
              <Row label="Chat model" value={config.chatModel} />
              <Row label="Embeddings" value={`${config.embeddingProvider}, ${config.embeddingModel}`} />
              <Row label="Email" value={env.smtpHost ? `SMTP, ${env.smtpHost}` : "not configured (logged)"} />
              <Row label="Billing" value={billingMode() === "stripe" ? "Stripe" : billingMode() === "demo" ? "demo mode" : "off"} />
            </dl>
            <div className="mt-4 space-y-3">
              {warnings.map((w) => (
                <Notice key={w} tone="danger" className="text-[13px]">
                  {w}
                </Notice>
              ))}
              {config.aiProvider === "mock" && warnings.length === 0 && (
                <Notice tone="warn" className="text-[13px]">
                  Mock mode: answers quote the best-matching passage instead of calling an LLM. Add <Code>ANTHROPIC_API_KEY</Code> or <Code>OPENAI_API_KEY</Code> to the{" "}
                  <Code>.env</Code> file next to <Code>docker-compose.yml</Code>, then restart (<Code>docker compose up -d</Code>, or stop and re-run{" "}
                  <Code>npm run dev</Code>).
                </Notice>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

const linkClass = "font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text";

function SideHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">{title}</h2>
        <p className="mt-0.5 text-sm text-fg-3">{description}</p>
      </div>
      {action}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-fg-3">{label}</dt>
      <dd className="min-w-0 truncate font-mono text-[13px] text-fg" title={value}>
        {value}
      </dd>
    </div>
  );
}
