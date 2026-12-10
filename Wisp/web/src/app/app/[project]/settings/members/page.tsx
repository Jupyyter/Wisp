import { Members } from "@/components/app/members";
import { SettingsHeader } from "@/components/app/settings-header";
import { env } from "@/lib/env";
import { checkMemberQuota, listActiveInvites, listMembers } from "@/lib/members";
import { can } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";

export default async function MembersSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project, user } = await requireProject((await params).project);
  const canManage = can(project.role, "members.manage");
  const [members, invites, full] = await Promise.all([
    listMembers(project.id),
    canManage ? listActiveInvites(project.id) : Promise.resolve([]),
    canManage ? checkMemberQuota(project.id, user.id) : Promise.resolve(null),
  ]);

  return (
    <>
      <SettingsHeader category="members" />
      <div className="max-w-4xl">
        <Members
          projectId={project.id}
          projectName={project.name}
          me={user.id}
          myRole={project.role}
          canManage={canManage}
          full={full}
          members={members.map((m) => ({ ...m, joinedAt: m.joinedAt.toISOString() }))}
          invites={invites.map((i) => ({
            id: i.id,
            url: `${env.appUrl}/invite/${i.token}`,
            role: i.role,
            creatorName: i.creatorName,
            uses: i.uses,
            maxUses: i.maxUses,
            expiresAt: i.expiresAt.toISOString(),
          }))}
        />
      </div>
    </>
  );
}
