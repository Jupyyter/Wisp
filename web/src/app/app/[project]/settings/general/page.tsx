import { DangerZone, ProjectProfile } from "@/components/app/project-settings";
import { SettingsHeader, SettingsSection } from "@/components/app/settings-header";
import { can } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

/** Project settings → General: the project's profile (picture, name, when it was made), then deleting or leaving it. */
export default async function GeneralSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project, bot } = await requireProject((await params).project);
  const isOwner = project.role === "owner";

  return (
    <>
      <SettingsHeader category="general" />
      <div className="max-w-2xl space-y-12">
        <SettingsSection title="Project profile" description="How the project appears in Wisp, to you and everyone working in it.">
          <ProjectProfile
            projectId={project.id}
            name={project.name}
            image={project.image}
            color={bot.accentColor}
            created={dateFmt.format(project.createdAt)}
            canEdit={can(project.role, "project.rename")}
          />
        </SettingsSection>

        <SettingsSection title={isOwner ? "Delete project" : "Leave project"}>
          <DangerZone projectId={project.id} name={project.name} isOwner={isOwner} />
        </SettingsSection>
      </div>
    </>
  );
}
