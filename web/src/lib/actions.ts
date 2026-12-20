"use server";

import { rm } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { generateApiKey } from "@/lib/ids";
import { enqueueIngest } from "@/lib/jobs";
import { authorize, CHATBOT_NAME_MAX, chatbotById } from "@/lib/chatbots";
import { getSession } from "@/lib/session";

/**
 * Server actions for what is inside a chatbot. Every action receives the
 * chatbot's id and checks that the signed-in person manages it and that
 * their role allows the change (see lib/permissions.ts).
 */

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

const refresh = () => revalidatePath("/app", "layout");

/* ------------------------------ assistant ----------------------------- */

const assistantSchema = z.object({
  name: z.string().trim().min(1, "Give the chatbot a name.").max(CHATBOT_NAME_MAX),
  greeting: z.string().trim().min(1, "Write a greeting.").max(300),
  systemPrompt: z.string().trim().min(10, "The instructions need at least 10 characters.").max(4000),
  handoffEnabled: z.boolean(),
});

export async function updateAssistant(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const auth = await authorize(formData.get("chatbotId"), "settings.manage");
  if (!auth.ok) return auth;
  const parsed = assistantSchema.safeParse({
    name: formData.get("name"),
    greeting: formData.get("greeting"),
    systemPrompt: formData.get("systemPrompt"),
    handoffEnabled: formData.get("handoffEnabled") === "on",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await db
    .update(schema.chatbots)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(schema.chatbots.id, auth.ctx.chatbot.id));
  refresh();
  return { ok: true };
}

/* -------------------------------- widget ------------------------------ */

const widgetSchema = z.object({
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour."),
  allowedOrigins: z.string().trim().max(2000),
});

/** Turns whatever was typed into a clean, comma-separated list of origins ("https://example.com"). */
function normaliseOrigins(input: string): { ok: true; value: string } | { ok: false; error: string } {
  const parts = input
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    try {
      const url = new URL(part.includes("://") ? part : `https://${part}`);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
      if (!out.includes(url.origin)) out.push(url.origin);
    } catch {
      return { ok: false, error: `"${part.slice(0, 60)}" is not a website address.` };
    }
  }
  return { ok: true, value: out.join(", ") };
}

export async function updateWidget(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const auth = await authorize(formData.get("chatbotId"), "settings.manage");
  if (!auth.ok) return auth;
  const parsed = widgetSchema.safeParse({
    accentColor: formData.get("accentColor"),
    allowedOrigins: formData.get("allowedOrigins") ?? "",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const origins = normaliseOrigins(parsed.data.allowedOrigins);
  if (!origins.ok) return origins;

  await db
    .update(schema.chatbots)
    .set({ accentColor: parsed.data.accentColor.toLowerCase(), allowedOrigins: origins.value, updatedAt: new Date() })
    .where(eq(schema.chatbots.id, auth.ctx.chatbot.id));
  refresh();
  return { ok: true };
}

/* ------------------------------ API keys ------------------------------ */

export async function createApiKey(chatbotId: string, name: string): Promise<ActionResult<{ key: string }>> {
  const auth = await authorize(chatbotId, "settings.manage");
  if (!auth.ok) return auth;
  const clean = name.trim().slice(0, 60) || "Default";
  const { key, prefix, hash } = generateApiKey();
  await db.insert(schema.apiKeys).values({ chatbotId: auth.ctx.chatbot.id, name: clean, prefix, keyHash: hash });
  refresh();
  return { ok: true, data: { key } };
}

export async function revokeApiKey(chatbotId: string, id: string): Promise<ActionResult> {
  const auth = await authorize(chatbotId, "settings.manage");
  if (!auth.ok) return auth;
  await db.delete(schema.apiKeys).where(and(eq(schema.apiKeys.id, id), eq(schema.apiKeys.chatbotId, auth.ctx.chatbot.id)));
  refresh();
  return { ok: true };
}

/* ------------------------------- sources ------------------------------ */

async function ownedSources(ids: string[], chatbotId: string) {
  const unique = Array.from(new Set(ids)).slice(0, 500);
  if (unique.length === 0) return [];
  return db.query.sources.findMany({
    where: and(inArray(schema.sources.id, unique), eq(schema.sources.chatbotId, chatbotId)),
  });
}

/** Deletes sources (and, by cascade, their chunks and jobs) plus any uploaded files. */
export async function deleteSources(chatbotId: string, ids: string[]): Promise<ActionResult<{ deleted: number }>> {
  const auth = await authorize(chatbotId, "sources.manage");
  if (!auth.ok) return auth;
  const { id: owner } = auth.ctx.chatbot;
  const sources = await ownedSources(ids, owner);
  if (sources.length === 0) return { ok: false, error: "Nothing to delete" };

  await db.delete(schema.sources).where(
    and(
      inArray(
        schema.sources.id,
        sources.map((s) => s.id),
      ),
      eq(schema.sources.chatbotId, owner),
    ),
  );
  await Promise.all(
    sources.filter((s) => s.filePath).map((s) => rm(path.resolve(env.uploadDir, s.filePath!), { force: true }).catch(() => {})),
  );
  refresh();
  return { ok: true, data: { deleted: sources.length } };
}

/** Queues sources for indexing again (after an embedding change, or to refresh a URL). */
export async function reindexSources(chatbotId: string, ids: string[]): Promise<ActionResult<{ queued: number }>> {
  const auth = await authorize(chatbotId, "sources.manage");
  if (!auth.ok) return auth;
  const sources = await ownedSources(ids, auth.ctx.chatbot.id);
  if (sources.length === 0) return { ok: false, error: "Nothing to re-index" };
  for (const s of sources) await enqueueIngest(s.id, auth.ctx.chatbot.id);
  refresh();
  return { ok: true, data: { queued: sources.length } };
}

/* ---------------------------- conversations --------------------------- */

/** The conversation, if it belongs to a chatbot the signed-in person manages. */
async function conversationForAgent(id: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "You are signed out. Sign in again." };
  const conversation = await db.query.conversations.findFirst({ where: eq(schema.conversations.id, id) });
  if (!conversation) return { ok: false as const, error: "Conversation not found" };
  const chatbot = await chatbotById(session.user.id, conversation.chatbotId);
  if (!chatbot) return { ok: false as const, error: "Conversation not found" };
  return { ok: true as const, conversation };
}

export async function setConversationStatus(id: string, status: "open" | "handoff" | "closed"): Promise<ActionResult> {
  const found = await conversationForAgent(id);
  if (!found.ok) return found;
  await db
    .update(schema.conversations)
    .set({ status })
    .where(eq(schema.conversations.id, id));
  if (status === "handoff") {
    // Taking a conversation over counts as handing it to a person.
    await db
      .update(schema.conversations)
      .set({ handoffAt: new Date() })
      .where(and(eq(schema.conversations.id, id), isNull(schema.conversations.handoffAt)));
  }
  refresh();
  return { ok: true };
}

export async function replyAsAgent(id: string, content: string): Promise<ActionResult> {
  const text = content.trim().slice(0, 4000);
  if (!text) return { ok: false, error: "Reply cannot be empty" };
  const found = await conversationForAgent(id);
  if (!found.ok) return found;

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.insert(schema.messages).values({ conversationId: id, role: "agent", content: text });
    await tx
      .update(schema.conversations)
      .set({ status: "handoff", lastMessageAt: now, handoffAt: found.conversation.handoffAt ?? now })
      .where(eq(schema.conversations.id, id));
  });
  refresh();
  return { ok: true };
}
