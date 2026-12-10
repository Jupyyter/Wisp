import { NoAccess, SettingsHeader } from "@/components/app/settings-header";
import { Badge } from "@/components/ui/card";
import { Code, Notice } from "@/components/ui/input";
import { billingMode } from "@/lib/billing";
import { configSummary, configWarnings, env } from "@/lib/env";
import { can } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";

export default async function ServerSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project } = await requireProject((await params).project);
  if (!can(project.role, "settings.manage")) {
    return (
      <>
        <SettingsHeader category="server" />
        <NoAccess />
      </>
    );
  }

  const config = configSummary();
  const warnings = configWarnings();
  const mode = billingMode();

  return (
    <>
      <SettingsHeader
        category="server"
        action={
          <Badge tone={config.aiProvider === "mock" ? "warn" : "ok"} dot>
            {config.aiProvider === "mock" ? "Mock AI" : "Live AI"}
          </Badge>
        }
      />
      <div className="max-w-3xl">
        <p className="mb-5 text-sm leading-relaxed text-fg-3">
          These values come from the <Code>.env</Code> file next to <Code>docker-compose.yml</Code> and apply to every project on this server. Change them there, then
          restart (<Code>docker compose up -d</Code>, or stop and re-run <Code>npm run dev</Code>).
        </p>
        <dl className="divide-y divide-line border-y border-line text-sm">
          <Row label="Chat provider" value={config.aiProvider} />
          <Row label="Chat model" value={config.chatModel} />
          <Row label="Embeddings" value={`${config.embeddingProvider}, ${config.embeddingModel}`} />
          <Row label="Email" value={env.smtpHost ? `SMTP, ${env.smtpHost}` : "not configured (printed to the log)"} />
          <Row label="Sign-in" value={config.signIn.replace(/ \+ /g, ", ")} />
          <Row label="Billing" value={mode === "stripe" ? config.billing.replace(/^stripe/, "Stripe") : mode === "demo" ? "demo mode" : "off (no Stripe key)"} />
          <Row label="Public address" value={env.appUrl} />
        </dl>
        <div className="mt-5 space-y-3">
          {warnings.map((w) => (
            <Notice key={w} tone="danger" className="text-[13px]">
              {w}
            </Notice>
          ))}
          {config.aiProvider === "mock" && warnings.length === 0 && (
            <Notice tone="warn" className="text-[13px]">
              Mock mode: answers quote the best-matching passage instead of calling a language model. Add <Code>ANTHROPIC_API_KEY</Code> or <Code>OPENAI_API_KEY</Code> to
              the <Code>.env</Code> file and restart.
            </Notice>
          )}
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-fg-3">{label}</dt>
      <dd className="min-w-0 truncate font-mono text-[13px] text-fg" title={value}>
        {value}
      </dd>
    </div>
  );
}
