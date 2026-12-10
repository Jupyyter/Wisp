import { AssistantForm } from "@/components/app/bot-settings-form";
import { NoAccess, SettingsHeader } from "@/components/app/settings-header";
import { can } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";

export default async function AssistantSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project, bot } = await requireProject((await params).project);
  return (
    <>
      <SettingsHeader category="assistant" />
      {can(project.role, "settings.manage") ? (
        <AssistantForm
          projectId={project.id}
          bot={{ name: bot.name, greeting: bot.greeting, systemPrompt: bot.systemPrompt, handoffEnabled: bot.handoffEnabled, accentColor: bot.accentColor }}
        />
      ) : (
        <NoAccess />
      )}
    </>
  );
}
