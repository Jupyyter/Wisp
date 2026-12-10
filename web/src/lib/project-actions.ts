"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { checkProjectQuota } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { projectHome } from "@/lib/links";
import { acceptInvite, checkMemberQuota, createInvite, INVITE_EXPIRY_DAYS, INVITE_USES } from "@/lib/members";
import { ASSIGNABLE_ROLES, toRole } from "@/lib/permissions";
import { removeStoredPicture, storePicture } from "@/lib/pictures";
import { authorize, createProject, deleteProjectData, LAST_PROJECT_COOKIE, PROJECT_NAME_MAX } from "@/lib/projects";
import { getSession } from "@/lib/session";

/**
 * Server actions for projects as a whole: creating, renaming, their picture,
 * deleting and leaving them, their members and their invite links.
 */

const refresh = () => revalidatePath("/app", "layout");

async function rememberProject(slug: string) {
  (await cookies()).set(LAST_PROJECT_COOKIE, slug, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
}

async function forgetProject(slug: string) {
  const jar = await cookies();
  if (jar.get(LAST_PROJECT_COOKIE)?.value === slug) jar.delete(LAST_PROJECT_COOKIE);
}

const nameSchema = z
  .string()
  .trim()
  .min(2, "Give the project a name of at least 2 characters.")
  .max(PROJECT_NAME_MAX, `Keep the name under ${PROJECT_NAME_MAX} characters.`);

/* ------------------------------ projects ------------------------------ */

export async function createProjectAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again." };
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { ok: false, error: name.error.issues[0]?.message ?? "Invalid name" };
  const quota = await checkProjectQuota(session.user.id);
  if (quota) return { ok: false, error: quota };

  const project = await createProject(session.user.id, name.data);
  await rememberProject(project.slug);
  refresh();
  redirect(projectHome(project.slug));
}

export async function renameProject(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const auth = await authorize(formData.get("projectId"), "project.rename");
  if (!auth.ok) return auth;
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { ok: false, error: name.error.issues[0]?.message ?? "Invalid name" };
  await db.update(schema.workspaces).set({ name: name.data }).where(eq(schema.workspaces.id, auth.ctx.project.id));
  refresh();
  return { ok: true };
}

/** Settings → General: a new project picture (already cropped and resized by the browser). */
export async function uploadProjectPicture(projectId: string, formData: FormData): Promise<ActionResult<{ image: string }>> {
  const auth = await authorize(projectId, "project.rename");
  if (!auth.ok) return auth;
  const stored = await storePicture(formData);
  if (!stored.ok) return stored;
  await db.update(schema.workspaces).set({ image: stored.image }).where(eq(schema.workspaces.id, auth.ctx.project.id));
  await removeStoredPicture(auth.ctx.project.image);
  refresh();
  return { ok: true, data: { image: stored.image } };
}

export async function removeProjectPicture(projectId: string): Promise<ActionResult> {
  const auth = await authorize(projectId, "project.rename");
  if (!auth.ok) return auth;
  await db.update(schema.workspaces).set({ image: null }).where(eq(schema.workspaces.id, auth.ctx.project.id));
  await removeStoredPicture(auth.ctx.project.image);
  refresh();
  return { ok: true };
}

export async function deleteProjectAction(projectId: string, confirmName: string): Promise<ActionResult> {
  const auth = await authorize(projectId, "project.delete");
  if (!auth.ok) return auth;
  const { project } = auth.ctx;
  if (confirmName.trim() !== project.name.trim()) return { ok: false, error: "Type the project's name exactly as shown to confirm." };

  await deleteProjectData(project.id);
  await forgetProject(project.slug);
  refresh();
  redirect("/app");
}

export async function leaveProject(projectId: string): Promise<ActionResult> {
  const auth = await authorize(projectId);
  if (!auth.ok) return auth;
  const { project, user } = auth.ctx;
  if (project.role === "owner") {
    return { ok: false, error: "The owner can't leave. Make someone else the owner under Members first, or delete the project." };
  }
  await db.delete(schema.memberships).where(and(eq(schema.memberships.workspaceId, project.id), eq(schema.memberships.userId, user.id)));
  await forgetProject(project.slug);
  refresh();
  redirect("/app");
}

/* ------------------------------- members ------------------------------ */

async function membershipOf(workspaceId: string, userId: string) {
  return db.query.memberships.findFirst({
    where: and(eq(schema.memberships.workspaceId, workspaceId), eq(schema.memberships.userId, userId)),
  });
}

export async function changeMemberRole(projectId: string, userId: string, role: string): Promise<ActionResult> {
  const auth = await authorize(projectId, "members.manage");
  if (!auth.ok) return auth;
  const next = ASSIGNABLE_ROLES.find((r) => r === role);
  if (!next) return { ok: false, error: "Choose Admin or Agent." };
  if (userId === auth.ctx.user.id) return { ok: false, error: "You can't change your own role." };
  const member = await membershipOf(auth.ctx.project.id, userId);
  if (!member) return { ok: false, error: "That person is no longer in this project." };
  if (toRole(member.role) === "owner") return { ok: false, error: "The owner's role changes only by transferring ownership." };

  await db.update(schema.memberships).set({ role: next }).where(eq(schema.memberships.id, member.id));
  refresh();
  return { ok: true };
}

export async function removeMember(projectId: string, userId: string): Promise<ActionResult> {
  const auth = await authorize(projectId, "members.manage");
  if (!auth.ok) return auth;
  if (userId === auth.ctx.user.id) return { ok: false, error: "To remove yourself, leave the project under General." };
  const member = await membershipOf(auth.ctx.project.id, userId);
  if (!member) return { ok: true }; // already gone
  if (toRole(member.role) === "owner") return { ok: false, error: "The owner can't be removed." };

  await db.delete(schema.memberships).where(eq(schema.memberships.id, member.id));
  refresh();
  return { ok: true };
}

/** Makes another member the owner; the current owner stays on as an admin. */
export async function transferOwnership(projectId: string, userId: string): Promise<ActionResult> {
  const auth = await authorize(projectId, "project.delete");
  if (!auth.ok) return auth;
  const { project, user } = auth.ctx;
  if (userId === user.id) return { ok: false, error: "You already own this project." };
  const member = await membershipOf(project.id, userId);
  if (!member) return { ok: false, error: "That person is no longer in this project." };
  // The project will run on the new owner's plan, so it has to have room for one more project.
  const target = await db.query.user.findFirst({ where: eq(schema.user.id, userId), columns: { name: true } });
  const quota = await checkProjectQuota(userId, target?.name ?? "Their");
  if (quota) return { ok: false, error: `${quota} They can upgrade, or you can keep the project.` };

  await db.transaction(async (tx) => {
    await tx.update(schema.memberships).set({ role: "owner" }).where(eq(schema.memberships.id, member.id));
    await tx
      .update(schema.memberships)
      .set({ role: "admin" })
      .where(and(eq(schema.memberships.workspaceId, project.id), eq(schema.memberships.userId, user.id), ne(schema.memberships.id, member.id)));
  });
  refresh();
  return { ok: true };
}

/* ----------------------------- invite links --------------------------- */

const inviteSchema = z.object({
  role: z.enum(["admin", "agent"]),
  days: z.number().refine((d) => (INVITE_EXPIRY_DAYS as readonly number[]).includes(d), "Choose how long the link works."),
  maxUses: z
    .number()
    .nullable()
    .refine((n) => (INVITE_USES as readonly (number | null)[]).includes(n), "Choose how many people can use the link."),
});

export async function createInviteLink(
  projectId: string,
  options: { role: string; days: number; maxUses: number | null },
): Promise<ActionResult<{ url: string }>> {
  const auth = await authorize(projectId, "members.manage");
  if (!auth.ok) return auth;
  const parsed = inviteSchema.safeParse(options);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid options" };
  const quota = await checkMemberQuota(auth.ctx.project.id, auth.ctx.user.id);
  if (quota) return { ok: false, error: quota };

  const invite = await createInvite({
    workspaceId: auth.ctx.project.id,
    createdBy: auth.ctx.user.id,
    role: parsed.data.role,
    days: parsed.data.days,
    maxUses: parsed.data.maxUses,
  });
  refresh();
  return { ok: true, data: { url: `${env.appUrl}/invite/${invite.token}` } };
}

export async function revokeInviteLink(projectId: string, inviteId: string): Promise<ActionResult> {
  const auth = await authorize(projectId, "members.manage");
  if (!auth.ok) return auth;
  await db
    .update(schema.invites)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.invites.id, inviteId), eq(schema.invites.workspaceId, auth.ctx.project.id)));
  refresh();
  return { ok: true };
}

/** Joins the project behind an invite link, then opens it. */
export async function acceptInviteAction(token: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in first, then open the link again." };
  const result = await acceptInvite(token, session.user.id);
  if (!result.ok) return result;
  await rememberProject(result.slug);
  refresh();
  redirect(`${projectHome(result.slug)}${result.alreadyMember ? "" : "?joined=1"}`);
}
