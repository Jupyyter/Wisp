"use server";

import { rm } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { generateApiKey } from "@/lib/ids";
import { enqueueIngest } from "@/lib/jobs";
import { getContext } from "@/lib/session";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

async function ctxOrError() {
  const ctx = await getContext();
  if (!ctx) throw new Error("Not signed in");
  return ctx;
}

/* ---------------------------- bot settings ---------------------------- */

const botSchema = z.object({
  name: z.string().trim().min(1).max(60),
  greeting: z.string().trim().min(1).max(300),
  systemPrompt: z.string().trim().min(10).max(4000),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  allowedOrigins: z.string().trim().max(2000),
  handoffEnabled: z.boolean(),
});

export async function updateBot(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await ctxOrError();
  const parsed = botSchema.safeParse({
    name: formData.get("name"),
    greeting: formData.get("greeting"),
    systemPrompt: formData.get("systemPrompt"),
    accentColor: formData.get("accentColor"),
    allowedOrigins: formData.get("allowedOrigins") ?? "",
    handoffEnabled: formData.get("handoffEnabled") === "on",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await db
    .update(schema.bots)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(schema.bots.id, ctx.bot.id));
  revalidatePath("/app", "layout");
  return { ok: true };
}

/* ------------------------------ API keys ------------------------------ */

export async function createApiKey(name: string): Promise<ActionResult<{ key: string }>> {
  const ctx = await ctxOrError();
  const clean = name.trim().slice(0, 60) || "Default";
  const { key, prefix, hash } = generateApiKey();
  await db.insert(schema.apiKeys).values({ workspaceId: ctx.workspace.id, name: clean, prefix, keyHash: hash });
  revalidatePath("/app/settings");
  return { ok: true, data: { key } };
}

export async function revokeApiKey(id: string): Promise<ActionResult> {
  const ctx = await ctxOrError();
  await db
    .delete(schema.apiKeys)
    .where(and(eq(schema.apiKeys.id, id), eq(schema.apiKeys.workspaceId, ctx.workspace.id)));
  revalidatePath("/app/settings");
  return { ok: true };
}

/* ------------------------------- sources ------------------------------ */

async function ownedSources(ids: string[], workspaceId: string) {
  const unique = Array.from(new Set(ids)).slice(0, 500);
  if (unique.length === 0) return [];
  return db.query.sources.findMany({
    where: and(inArray(schema.sources.id, unique), eq(schema.sources.workspaceId, workspaceId)),
  });
}

/** Deletes sources (and, by cascade, their chunks and jobs) plus any uploaded files. */
export async function deleteSources(ids: string[]): Promise<ActionResult<{ deleted: number }>> {
  const ctx = await ctxOrError();
  const sources = await ownedSources(ids, ctx.workspace.id);
  if (sources.length === 0) return { ok: false, error: "Nothing to delete" };

  await db.delete(schema.sources).where(
    and(
      inArray(
        schema.sources.id,
        sources.map((s) => s.id),
      ),
      eq(schema.sources.workspaceId, ctx.workspace.id),
    ),
  );
  await Promise.all(
    sources
      .filter((s) => s.filePath)
      .map((s) => rm(path.resolve(env.uploadDir, s.filePath!), { force: true }).catch(() => {})),
  );
  revalidatePath("/app", "layout");
  return { ok: true, data: { deleted: sources.length } };
}

/** Queues sources for indexing again (after an embedding change, or to refresh a URL). */
export async function reindexSources(ids: string[]): Promise<ActionResult<{ queued: number }>> {
  const ctx = await ctxOrError();
  const sources = await ownedSources(ids, ctx.workspace.id);
  if (sources.length === 0) return { ok: false, error: "Nothing to re-index" };
  for (const s of sources) await enqueueIngest(s.id, ctx.workspace.id);
  revalidatePath("/app/sources");
  return { ok: true, data: { queued: sources.length } };
}

/* ---------------------------- conversations --------------------------- */

export async function setConversationStatus(
  id: string,
  status: "open" | "handoff" | "closed",
): Promise<ActionResult> {
  const ctx = await ctxOrError();
  await db
    .update(schema.conversations)
    .set({ status })
    .where(and(eq(schema.conversations.id, id), eq(schema.conversations.workspaceId, ctx.workspace.id)));
  revalidatePath("/app/conversations");
  return { ok: true };
}

export async function replyAsAgent(id: string, content: string): Promise<ActionResult> {
  const ctx = await ctxOrError();
  const text = content.trim().slice(0, 4000);
  if (!text) return { ok: false, error: "Reply cannot be empty" };
  const conversation = await db.query.conversations.findFirst({
    where: and(eq(schema.conversations.id, id), eq(schema.conversations.workspaceId, ctx.workspace.id)),
  });
  if (!conversation) return { ok: false, error: "Conversation not found" };

  await db.transaction(async (tx) => {
    await tx.insert(schema.messages).values({ conversationId: id, role: "agent", content: text });
    await tx
      .update(schema.conversations)
      .set({ status: "handoff", lastMessageAt: new Date() })
      .where(eq(schema.conversations.id, id));
  });
  revalidatePath(`/app/conversations/${id}`);
  return { ok: true };
}
