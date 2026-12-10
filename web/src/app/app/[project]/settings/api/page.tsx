import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ApiKeys } from "@/components/app/api-keys";
import { NoAccess, SettingsHeader, SettingsSection } from "@/components/app/settings-header";
import { CodeBlock } from "@/components/ui/code-block";
import { Code } from "@/components/ui/input";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { can } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";

const linkClass = "font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text";

export default async function ApiSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project } = await requireProject((await params).project);
  if (!can(project.role, "settings.manage")) {
    return (
      <>
        <SettingsHeader category="api" />
        <NoAccess />
      </>
    );
  }

  const keys = await db.query.apiKeys.findMany({
    where: eq(schema.apiKeys.workspaceId, project.id),
    orderBy: [desc(schema.apiKeys.createdAt)],
  });
  const curl = `curl -N ${env.appUrl}/api/v1/chat \\
  -H "Authorization: Bearer wsp_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"message":"What is your refund policy?"}'`;

  return (
    <>
      <SettingsHeader category="api" />
      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-12">
        <SettingsSection
          title="API keys"
          description="Each key works for this project only. Keys are stored hashed, so you see each one once."
          className="min-w-0 lg:col-span-7"
        >
          <ApiKeys
            projectId={project.id}
            keys={keys.map((k) => ({
              id: k.id,
              name: k.name,
              prefix: k.prefix,
              createdAt: k.createdAt.toISOString(),
              lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
            }))}
          />
        </SettingsSection>

        <SettingsSection title="Calling the API" description="The same streaming protocol the widget uses." className="min-w-0 lg:col-span-5">
          <CodeBlock code={curl} language="bash" title="cURL" />
          <p className="mt-3 text-[13px] leading-relaxed text-fg-3">
            The answer arrives as an event stream (<Code>meta</Code>, <Code>citations</Code>, <Code>delta</Code>, <Code>handoff</Code>, <Code>done</Code>). Full reference
            in the{" "}
            <Link href="/docs" className={linkClass}>
              API docs
            </Link>
            .
          </p>
        </SettingsSection>
      </div>
    </>
  );
}
