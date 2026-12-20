"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { checkChatbotQuota } from "@/lib/billing";
import { authorize, CHATBOT_NAME_MAX, createChatbot, deleteChatbotData } from "@/lib/chatbots";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { FACE_COUNT } from "@/lib/faces";
import { chatbotHome } from "@/lib/links";
import { acceptInvite, checkManagerQuota, createInvite, INVITE_EXPIRY_DAYS, INVITE_USES } from "@/lib/managers";
import { ASSIGNABLE_ROLES, toRole } from "@/lib/permissions";
import { removeStoredPicture, storePicture } from "@/lib/pictures";
import { getSession } from "@/lib/session";

/**
 * Server actions for chatbots as a whole: creating them, their picture,
 * deleting them, and the people who manage them. What is inside a chatbot
 * (its assistant, sources, conversations, keys) is in lib/actions.ts.
 */

const refresh = () => revalidatePath("/app", "layout");

/* ------------------------------ chatbots ------------------------------ */

const faceSchema = z.number().int().min(0).max(FACE_COUNT - 1);

const newSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the chatbot a name.")
    .max(CHATBOT_NAME_MAX, `Keep the name under ${CHATBOT_NAME_MAX} characters.`)
    .transform((name) => name.replace(/\s+/g, " ")),
  face: faceSchema.optional(),
});

/** Creates a chatbot and returns its address; the page that asked opens it. */
export async function createChatbotAction(input: { name: string; face?: number }): Promise<ActionResult<{ slug: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again." };
  const parsed = newSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid name" };
  const quota = await checkChatbotQuota(session.user.id);
  if (quota) return { ok: false, error: quota };

  const chatbot = await createChatbot(session.user.id, parsed.data);
  refresh();
  return { ok: true, data: { slug: chatbot.slug } };
}

/** Assistant: a new picture (already cropped and resized by the browser). */
export async function uploadChatbotPicture(chatbotId: string, formData: FormData): Promise<ActionResult<{ image: string }>> {
  const auth = await authorize(chatbotId, "settings.manage");
  if (!auth.ok) return auth;
  const stored = await storePicture(formData);
  if (!stored.ok) return stored;
  await db.update(schema.chatbots).set({ image: stored.image, updatedAt: new Date() }).where(eq(schema.chatbots.id, auth.ctx.chatbot.id));
  await removeStoredPicture(auth.ctx.chatbot.image);
  refresh();
  return { ok: true, data: { image: stored.image } };
}

/** Back to its drawn face. */
export async function removeChatbotPicture(chatbotId: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "settings.manage");
  if (!auth.ok) return auth;
  await db.update(schema.chatbots).set({ image: null, updatedAt: new Date() }).where(eq(schema.chatbots.id, auth.ctx.chatbot.id));
  await removeStoredPicture(auth.ctx.chatbot.image);
  refresh();
  return { ok: true };
}

/** Draws it with another face. */
export async function changeChatbotFace(chatbotId: string, face: number): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "settings.manage");
  if (!auth.ok) return auth;
  const parsed = faceSchema.safeParse(face);
  if (!parsed.success) return { ok: false, error: "That face doesn't exist." };
  await db.update(schema.chatbots).set({ face: parsed.data, updatedAt: new Date() }).where(eq(schema.chatbots.id, auth.ctx.chatbot.id));
  refresh();
  return { ok: true };
}

export async function deleteChatbot(chatbotId: string, confirmName: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "chatbot.delete");
  if (!auth.ok) return auth;
  const { chatbot } = auth.ctx;
  if (confirmName.trim() !== chatbot.name.trim()) return { ok: false, error: "Type the chatbot's name exactly as shown to confirm." };

  await deleteChatbotData(chatbot.id);
  refresh();
  redirect("/app");
}

/* ------------------------------- managers ----------------------------- */

export async function leaveChatbot(chatbotId: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId);
  if (!auth.ok) return auth;
  const { chatbot, user } = auth.ctx;
  if (chatbot.role === "owner") {
    return { ok: false, error: "The owner can't leave. Make someone else the owner first, or delete the chatbot." };
  }
  await db.delete(schema.managers).where(and(eq(schema.managers.chatbotId, chatbot.id), eq(schema.managers.userId, user.id)));
  refresh();
  redirect("/app");
}

async function managerRow(chatbotId: string, userId: string) {
  return db.query.managers.findFirst({
    where: and(eq(schema.managers.chatbotId, chatbotId), eq(schema.managers.userId, userId)),
  });
}

export async function changeManagerRole(chatbotId: string, userId: string, role: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "managers.manage");
  if (!auth.ok) return auth;
  const next = ASSIGNABLE_ROLES.find((r) => r === role);
  if (!next) return { ok: false, error: "Choose Admin or Agent." };
  if (userId === auth.ctx.user.id) return { ok: false, error: "You can't change your own role." };
  const manager = await managerRow(auth.ctx.chatbot.id, userId);
  if (!manager) return { ok: false, error: "That person no longer manages this chatbot." };
  if (toRole(manager.role) === "owner") return { ok: false, error: "The owner's role changes only by transferring ownership." };

  await db.update(schema.managers).set({ role: next }).where(eq(schema.managers.id, manager.id));
  refresh();
  return { ok: true };
}

export async function removeManager(chatbotId: string, userId: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "managers.manage");
  if (!auth.ok) return auth;
  if (userId === auth.ctx.user.id) return { ok: false, error: "To remove yourself, use Leave." };
  const manager = await managerRow(auth.ctx.chatbot.id, userId);
  if (!manager) return { ok: true }; // already gone
  if (toRole(manager.role) === "owner") return { ok: false, error: "The owner can't be removed." };

  await db.delete(schema.managers).where(eq(schema.managers.id, manager.id));
  refresh();
  return { ok: true };
}

/** Makes another manager the owner; the current owner stays on as an admin. */
export async function transferOwnership(chatbotId: string, userId: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "chatbot.delete");
  if (!auth.ok) return auth;
  const { chatbot, user } = auth.ctx;
  if (userId === user.id) return { ok: false, error: "You already own this chatbot." };
  const manager = await managerRow(chatbot.id, userId);
  if (!manager) return { ok: false, error: "That person no longer manages this chatbot." };
  // The chatbot will run on the new owner's plan, so that plan has to have room for one more.
  const target = await db.query.user.findFirst({ where: eq(schema.user.id, userId), columns: { name: true } });
  const quota = await checkChatbotQuota(userId, target?.name ?? "That person");
  if (quota) return { ok: false, error: `${quota} They can upgrade, or you can keep it.` };

  await db.transaction(async (tx) => {
    await tx.update(schema.managers).set({ role: "owner" }).where(eq(schema.managers.id, manager.id));
    await tx
      .update(schema.managers)
      .set({ role: "admin" })
      .where(and(eq(schema.managers.chatbotId, chatbot.id), eq(schema.managers.userId, user.id), ne(schema.managers.id, manager.id)));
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
  chatbotId: string,
  options: { role: string; days: number; maxUses: number | null },
): Promise<ActionResult<{ url: string }>> {
  const auth = await authorize(chatbotId, "managers.manage");
  if (!auth.ok) return auth;
  const parsed = inviteSchema.safeParse(options);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid options" };
  const quota = await checkManagerQuota(auth.ctx.chatbot.id, auth.ctx.user.id);
  if (quota) return { ok: false, error: quota };

  const invite = await createInvite({ chatbotId: auth.ctx.chatbot.id, createdBy: auth.ctx.user.id, ...parsed.data });
  refresh();
  return { ok: true, data: { url: `${env.appUrl}/invite/${invite.token}` } };
}

export async function revokeInviteLink(chatbotId: string, inviteId: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "managers.manage");
  if (!auth.ok) return auth;
  await db
    .update(schema.invites)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.invites.id, inviteId), eq(schema.invites.chatbotId, auth.ctx.chatbot.id)));
  refresh();
  return { ok: true };
}

/** Accepts an invite link, then opens the chatbot behind it. */
export async function acceptInviteAction(token: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in first, then open the link again." };
  const result = await acceptInvite(token, session.user.id);
  if (!result.ok) return result;
  refresh();
  redirect(`${chatbotHome(result.slug)}${result.already ? "" : "?joined=1"}`);
}
