import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { WidgetForm } from "@/components/app/bot-settings-form";
import { NoAccess, SettingsHeader, SettingsSection } from "@/components/app/settings-header";
import { buttonClass } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { env } from "@/lib/env";
import { can } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";
import { embedSnippet } from "@/lib/snippet";

export default async function WidgetSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project, bot } = await requireProject((await params).project);
  if (!can(project.role, "settings.manage")) {
    return (
      <>
        <SettingsHeader category="widget" />
        <NoAccess />
      </>
    );
  }

  return (
    <>
      <SettingsHeader
        category="widget"
        action={
          <Link href={`/demo?key=${bot.publicKey}`} className={buttonClass({ variant: "outline" })}>
            Try it on the demo page <ExternalLink className="size-3.5" />
          </Link>
        }
      />
      <div className="space-y-14">
        <WidgetForm projectId={project.id} bot={{ accentColor: bot.accentColor, allowedOrigins: bot.allowedOrigins, name: bot.name, greeting: bot.greeting }} />

        <SettingsSection
          title="Add it to your website"
          description="Paste this before the closing </body> tag of every page that should show the chat button."
          className="max-w-3xl"
        >
          <CodeBlock code={embedSnippet(env.appUrl, bot.publicKey)} language="html" />
          <p className="mt-3 text-[13px] leading-relaxed text-fg-3">
            The key in the snippet is public: it can only chat with this assistant, never read the project&apos;s data. Add{" "}
            <code className="code-inline">data-theme=&quot;auto&quot;</code> to follow the website&apos;s light or dark mode.
          </p>
        </SettingsSection>
      </div>
    </>
  );
}
