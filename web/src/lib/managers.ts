import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { checkSeatQuota, ownerOf } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { generateInviteToken } from "@/lib/ids";
import { toRole, type Role } from "@/lib/permissions";

/* ------------------------------------------------------------------ */
/* Managers                                                            */
/* ------------------------------------------------------------------ */

type ManagerRow = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  joinedAt: Date;
};

const ROLE_ORDER: Record<Role, number> = { owner: 0, admin: 1, agent: 2 };

/** Who manages a chatbot: the owner first, then admins, then agents, each in the order they joined. */
export async function listManagers(chatbotId: string): Promise<ManagerRow[]> {
  const rows = await db
    .select({
      userId: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      image: schema.user.image,
      role: schema.managers.role,
      joinedAt: schema.managers.createdAt,
    })
    .from(schema.managers)
    .innerJoin(schema.user, eq(schema.user.id, schema.managers.userId))
    .where(eq(schema.managers.chatbotId, chatbotId))
    .orderBy(asc(schema.managers.createdAt));
  return rows
    .map((r) => ({ ...r, role: toRole(r.role) }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.joinedAt.getTime() - b.joinedAt.getTime());
}

/**
 * Null when someone new can still join, else why not. Managers count against
 * the plan of the chatbot's owner, across all of the owner's chatbots.
 */
export async function checkManagerQuota(chatbotId: string, viewerId?: string | null) {
  const owner = await ownerOf(chatbotId);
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

export async function createInvite(args: { chatbotId: string; createdBy: string; role: Exclude<Role, "owner">; days: number; maxUses: number | null }) {
  const [invite] = await db
    .insert(schema.invites)
    .values({
      chatbotId: args.chatbotId,
      token: generateInviteToken(),
      role: args.role,
      createdBy: args.createdBy,
      maxUses: args.maxUses,
      expiresAt: new Date(Date.now() + args.days * 24 * 60 * 60 * 1000),
    })
    .returning();
  return invite;
}

/** The chatbot's links that still work, newest first. */
export async function listActiveInvites(chatbotId: string) {
  const rows = await db
    .select({ invite: schema.invites, creatorName: schema.user.name })
    .from(schema.invites)
    .leftJoin(schema.user, eq(schema.user.id, schema.invites.createdBy))
    .where(
      and(
        eq(schema.invites.chatbotId, chatbotId),
        sql`${schema.invites.revokedAt} is null`,
        sql`${schema.invites.expiresAt} > now()`,
        sql`(${schema.invites.maxUses} is null or ${schema.invites.uses} < ${schema.invites.maxUses})`,
      ),
    )
    .orderBy(desc(schema.invites.createdAt));
  return rows.map((r) => ({ ...r.invite, role: toRole(r.invite.role), creatorName: r.creatorName }));
}

/** An invite link with the chatbot it leads to and who made it (for the public /invite page). */
export async function findInvite(token: string) {
  if (!/^[a-z0-9]{20,64}$/.test(token)) return null;
  const [row] = await db
    .select({
      invite: schema.invites,
      chatbot: {
        id: schema.chatbots.id,
        slug: schema.chatbots.slug,
        name: schema.chatbots.name,
        image: schema.chatbots.image,
        face: schema.chatbots.face,
        accentColor: schema.chatbots.accentColor,
      },
      creatorName: schema.user.name,
    })
    .from(schema.invites)
    .innerJoin(schema.chatbots, eq(schema.chatbots.id, schema.invites.chatbotId))
    .leftJoin(schema.user, eq(schema.user.id, schema.invites.createdBy))
    .where(eq(schema.invites.token, token))
    .limit(1);
  if (!row) return null;
  return { ...row, role: toRole(row.invite.role), state: inviteState(row.invite) };
}

export type AcceptResult =
  | { ok: true; slug: string; already: boolean }
  | { ok: false; error: string };

/**
 * Makes the user a manager of the invite's chatbot. Runs in one transaction
 * with the invite row locked, so a single-use link can't be used twice at once.
 */
export async function acceptInvite(token: string, userId: string): Promise<AcceptResult> {
  return db.transaction(async (tx) => {
    const [invite] = await tx.select().from(schema.invites).where(eq(schema.invites.token, token)).for("update").limit(1);
    if (!invite) return { ok: false, error: "This invite link doesn't exist." };
    const chatbot = await tx.query.chatbots.findFirst({ where: eq(schema.chatbots.id, invite.chatbotId) });
    if (!chatbot) return { ok: false, error: "The chatbot this link leads to has been deleted." };

    const existing = await tx.query.managers.findFirst({
      where: and(eq(schema.managers.chatbotId, chatbot.id), eq(schema.managers.userId, userId)),
    });
    if (existing) return { ok: true, slug: chatbot.slug, already: true };

    const state = inviteState(invite);
    if (state === "revoked") return { ok: false, error: "This invite link was turned off. Ask for a new one." };
    if (state === "expired") return { ok: false, error: "This invite link has expired. Ask for a new one." };
    if (state === "used-up") return { ok: false, error: "This invite link has already been used. Ask for a new one." };

    const [owner] = await tx
      .select({ userId: schema.managers.userId })
      .from(schema.managers)
      .where(and(eq(schema.managers.chatbotId, chatbot.id), eq(schema.managers.role, "owner")))
      .limit(1);
    if (owner && (await checkSeatQuota(owner.userId, { joining: userId, tx }))) {
      return { ok: false, error: `${chatbot.name} can't take more managers right now. Its owner can make room.` };
    }

    await tx.insert(schema.managers).values({ chatbotId: chatbot.id, userId, role: toRole(invite.role) === "admin" ? "admin" : "agent" });
    await tx
      .update(schema.invites)
      .set({ uses: sql`${schema.invites.uses} + 1` })
      .where(eq(schema.invites.id, invite.id));
    return { ok: true, slug: chatbot.slug, already: false };
  });
}
