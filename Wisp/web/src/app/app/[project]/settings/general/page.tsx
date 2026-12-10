import Link from "next/link";
import { OpenAccount } from "@/components/app/account-store";
import { DangerZone, ProjectNameForm } from "@/components/app/project-settings";
import { ProjectTile } from "@/components/app/project-tile";
import { SettingsHeader, SettingsSection } from "@/components/app/settings-header";
import { Badge } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { projectBilling } from "@/lib/billing";
import { env } from "@/lib/env";
import { memberCount } from "@/lib/members";
import { can, ROLE_INFO } from "@/lib/permissions";
import { PLAN_CATALOG } from "@/lib/plans";
import { requireProject } from "@/lib/projects";

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

export default async function GeneralSettings({ params }: { params: Promise<{ project: string }> }) {
  const { project, bot } = await requireProject((await params).project);
  const [members, billing] = await Promise.all([memberCount(project.id), projectBilling(project.id)]);
  const plan = PLAN_CATALOG[billing?.plan ?? "free"];
  const isOwner = project.role === "owner";
  const address = `${env.appUrl}/app/${project.slug}`;

  return (
    <>
      <SettingsHeader category="general" />
      <div className="max-w-3xl space-y-12">
        <SettingsSection title="Name" description="What the project is called everywhere in Wisp.">
          <div className="flex items-start gap-4">
            <ProjectTile name={project.name} color={bot.accentColor} className="mt-[1.625rem] size-10 text-base" />
            <div className="min-w-0 flex-1">
              <ProjectNameForm projectId={project.id} name={project.name} canRename={can(project.role, "project.rename")} />
            </div>
          </div>
          {can(project.role, "settings.manage") && (
            <p className="mt-3 text-[13px] text-fg-3">
              The tile takes the assistant&apos;s accent colour; change it under{" "}
              <Link href={`/app/${project.slug}/settings/widget`} className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
                Widget
              </Link>
              .
            </p>
          )}
        </SettingsSection>

        <SettingsSection title="Details">
          <dl className="divide-y divide-line border-y border-line text-sm">
            <Row label="Address">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-mono text-[13px] text-fg" title={address}>
                  /app/{project.slug}
                </span>
                <CopyButton value={address} />
              </span>
            </Row>
            <Row label="Your role">
              <span className="text-right">
                <Badge tone={project.role === "agent" ? "neutral" : "brand"}>{ROLE_INFO[project.role].label}</Badge>
                <span className="mt-1 block text-[13px] text-fg-3">{ROLE_INFO[project.role].description}</span>
              </span>
            </Row>
            <Row label="Plan">
              <span className="text-right">
                <span className="flex items-center justify-end gap-2.5">
                  <span className="text-fg">{isOwner ? `Your ${plan.name} plan` : `${billing?.ownerName ?? "The owner"}'s ${plan.name} plan`}</span>
                  {isOwner && (
                    <OpenAccount tab="usage" className="text-[13px] font-[550] text-brand-text hover:underline">
                      See usage
                    </OpenAccount>
                  )}
                </span>
                <span className="mt-1 block text-[13px] text-fg-3">The project&apos;s messages, sources and team count against its owner&apos;s plan.</span>
              </span>
            </Row>
            <Row label="Members">
              <Link href={`/app/${project.slug}/settings/members`} className="text-fg hover:text-brand-text hover:underline">
                {members === 1 ? "1 person" : `${members} people`}
              </Link>
            </Row>
            <Row label="Created">
              <span className="text-fg">{dateFmt.format(project.createdAt)}</span>
            </Row>
          </dl>
        </SettingsSection>

        <SettingsSection title="Danger zone">
          <DangerZone projectId={project.id} name={project.name} isOwner={isOwner} />
          {isOwner && (
            <p className="mt-3 text-[13px] text-fg-3">
              Want to hand the project over instead? Make someone else the owner under{" "}
              <Link href={`/app/${project.slug}/settings/members`} className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
                Members
              </Link>
              ; you stay on as an admin and can leave afterwards.
            </p>
          )}
        </SettingsSection>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <dt className="shrink-0 pt-0.5 text-fg-3">{label}</dt>
      <dd className="flex min-w-0 justify-end">{children}</dd>
    </div>
  );
}
