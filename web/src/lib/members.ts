import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { checkSeatQuota, ownerOf } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { generateInviteToken } from "@/lib/ids";
import { toRole, type Role } from "@/lib/permissions";

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

export type MemberRow = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  joinedAt: Date;
};

const ROLE_ORDER: Record<Role, number> = { owner: 0, admin: 1, agent: 2 };

/** People in a project: the owner first, then admins, then agents, each in the order they joined. */
export async function listMembers(workspaceId: string): Promise<MemberRow[]> {
  const rows = await db
    .select({
      userId: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      image: schema.user.image,
      role: schema.memberships.role,
      joinedAt: schema.memberships.createdAt,
    })
    .from(schema.memberships)
    .innerJoin(schema.user, eq(schema.user.id, schema.memberships.userId))
    .where(eq(schema.memberships.workspaceId, workspaceId))
    .orderBy(asc(schema.memberships.createdAt));
  return rows
    .map((r) => ({ ...r, role: toRole(r.role) }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.joinedAt.getTime() - b.joinedAt.getTime());
}

export async function memberCount(workspaceId: string) {
  const [{ n }] = await db.select({ n: count() }).from(schema.memberships).where(eq(schema.memberships.workspaceId, workspaceId));
  return Number(n);
}

/**
 * Null when someone new can still join the project, else why not. Team
 * members count against the plan of the project's owner, across all of the
 * owner's projects.
 */
export async function checkMemberQuota(workspaceId: string, viewerId?: string | null) {
  const owner = await ownerOf(workspaceId);
  return owner ? checkSeatQuota(owner, { viewer: viewerId }) : null;
}

/* ------------------------------------------------------------------ */
/* Invite links                                                        */
/* ------------------------------------------------------------------ */

export const INVITE_EXPIRY_DAYS = [1, 7, 30] as const;
export const INVITE_USES = [1, 5, 25, null] as const; // null = no limit

export type InviteState = "active" | "expired" | "used-up" | "revoked";

export function inviteState(invite: Pick<schema.Invite, "revokedAt" | "expiresAt" | "maxUses" | "uses">, now = new Date()): InviteState {
  if (invite.revokedAt) return "revoked";
  if (invite.expiresAt.getTime() <= now.getTime()) return "expired";
  if (invite.maxUses !== null && invite.uses >= invite.maxUses) return "used-up";
  return "active";
}

export async function createInvite(args: { workspaceId: string; createdBy: string; role: Exclude<Role, "owner">; days: number; maxUses: number | null }) {
  const [invite] = await db
    .insert(schema.invites)
    .values({
      workspaceId: args.workspaceId,
      token: generateInviteToken(),
      role: args.role,
      createdBy: args.createdBy,
      maxUses: args.maxUses,
      expiresAt: new Date(Date.now() + args.days * 24 * 60 * 60 * 1000),
    })
    .returning();
  return invite;
}

/** The project's links that still work, newest first. */
export async function listActiveInvites(workspaceId: string) {
  const rows = await db
    .select({ invite: schema.invites, creatorName: schema.user.name })
    .from(schema.invites)
    .leftJoin(schema.user, eq(schema.user.id, schema.invites.createdBy))
    .where(
      and(
        eq(schema.invites.workspaceId, workspaceId),
        sql`${schema.invites.revokedAt} is null`,
        sql`${schema.invites.expiresAt} > now()`,
        sql`(${schema.invites.maxUses} is null or ${schema.invites.uses} < ${schema.invites.maxUses})`,
      ),
    )
    .orderBy(desc(schema.invites.createdAt));
  return rows.map((r) => ({ ...r.invite, role: toRole(r.invite.role), creatorName: r.creatorName }));
}

/** An invite link with the project it leads to and who made it (for the public /invite page). */
export async function findInvite(token: string) {
  if (!/^[a-z0-9]{20,64}$/.test(token)) return null;
  const [row] = await db
    .select({
      invite: schema.invites,
      project: { id: schema.workspaces.id, slug: schema.workspaces.slug, name: schema.workspaces.name, image: schema.workspaces.image },
      accentColor: schema.bots.accentColor,
      creatorName: schema.user.name,
    })
    .from(schema.invites)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.invites.workspaceId))
    .leftJoin(schema.bots, eq(schema.bots.workspaceId, schema.workspaces.id))
    .leftJoin(schema.user, eq(schema.user.id, schema.invites.createdBy))
    .where(eq(schema.invites.token, token))
    .limit(1);
  if (!row) return null;
  return { ...row, role: toRole(row.invite.role), state: inviteState(row.invite) };
}

export type AcceptResult =
  | { ok: true; slug: string; alreadyMember: boolean }
  | { ok: false; error: string };

/**
 * Adds the user to the invite's project. Runs in one transaction with the
 * invite row locked, so a single-use link can't be used twice at once.
 */
export async function acceptInvite(token: string, userId: string): Promise<AcceptResult> {
  return db.transaction(async (tx) => {
    const [invite] = await tx.select().from(schema.invites).where(eq(schema.invites.token, token)).for("update").limit(1);
    if (!invite) return { ok: false, error: "This invite link doesn't exist." };
    const workspace = await tx.query.workspaces.findFirst({ where: eq(schema.workspaces.id, invite.workspaceId) });
    if (!workspace) return { ok: false, error: "The project this link leads to has been deleted." };

    const existing = await tx.query.memberships.findFirst({
      where: and(eq(schema.memberships.workspaceId, workspace.id), eq(schema.memberships.userId, userId)),
    });
    if (existing) return { ok: true, slug: workspace.slug, alreadyMember: true };

    const state = inviteState(invite);
    if (state === "revoked") return { ok: false, error: "This invite link was turned off. Ask for a new one." };
    if (state === "expired") return { ok: false, error: "This invite link has expired. Ask for a new one." };
    if (state === "used-up") return { ok: false, error: "This invite link has already been used. Ask for a new one." };

    const [owner] = await tx
      .select({ userId: schema.memberships.userId })
      .from(schema.memberships)
      .where(and(eq(schema.memberships.workspaceId, workspace.id), eq(schema.memberships.role, "owner")))
      .limit(1);
    const seats = owner ? await checkSeatQuota(owner.userId, { joining: userId, tx }) : null;
    if (seats) return { ok: false, error: `${workspace.name} has no room for you right now. ${seats}` };

    await tx.insert(schema.memberships).values({ workspaceId: workspace.id, userId, role: toRole(invite.role) === "admin" ? "admin" : "agent" });
    await tx
      .update(schema.invites)
      .set({ uses: sql`${schema.invites.uses} + 1` })
      .where(eq(schema.invites.id, invite.id));
    return { ok: true, slug: workspace.slug, alreadyMember: false };
  });
}
