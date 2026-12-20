import "server-only";
import { rm } from "node:fs/promises";
import path from "node:path";
import { and, asc, count, eq, inArray, type SQL } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { nextAccent } from "@/lib/accents";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { nextFace } from "@/lib/faces";
import { generatePublicKey, randomSuffix, slugify } from "@/lib/ids";
import { LAST_CHATBOT_COOKIE } from "@/lib/links";
import { can, toRole, type Permission, type Role } from "@/lib/permissions";
import { removeStoredPicture } from "@/lib/pictures";
import { getSession, requireUser, type SessionUser } from "@/lib/session";

/**
 * Chatbots. Everything a chatbot has (sources, conversations, API keys,
 * managers) hangs off its id. An account can own as many as its plan allows
 * and help manage any number of other people's; what it may do with each one
 * depends on its role there (see lib/permissions.ts). A chatbot runs on its
 * owner's plan.
 */

/** Path segments under /app that are, or were, pages of their own, so no chatbot may use them as its address. */
export const RESERVED_SLUGS = new Set([
  "new",
  "projects",
  "chatbots",
  "plans",
  "account",
  "join",
  "invite",
  "settings",
  "billing",
  "sources",
  "conversations",
  "playground",
  "knowledge",
  "inbox",
  "api",
  "app",
]);

/** A chatbot, as seen by one of its managers. */
export type ManagedChatbot = schema.Chatbot & { role: Role };
export type ChatbotContext = { user: SessionUser; chatbot: ManagedChatbot };

/* ------------------------------------------------------------------ */
/* Looking chatbots up                                                 */
/* ------------------------------------------------------------------ */

async function findManaged(userId: string, where: SQL): Promise<ManagedChatbot | null> {
  const [row] = await db
    .select({ chatbot: schema.chatbots, role: schema.managers.role })
    .from(schema.managers)
    .innerJoin(schema.chatbots, eq(schema.chatbots.id, schema.managers.chatbotId))
    .where(and(eq(schema.managers.userId, userId), where))
    .limit(1);
  return row ? { ...row.chatbot, role: toRole(row.role) } : null;
}

/** A chatbot the user manages, by its address (slug). Memoised per request. */
const chatbotBySlug = cache(async (userId: string, slug: string) => findManaged(userId, eq(schema.chatbots.slug, slug)));

/** A chatbot the user manages, by id. Memoised per request. */
export const chatbotById = cache(async (userId: string, id: string) => {
  if (!UUID.test(id)) return null;
  return findManaged(userId, eq(schema.chatbots.id, id));
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A chatbot's address from the URL; a malformed escape (`%E0`) simply matches none. */
function decodeSlug(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return "";
  }
}

/**
 * For pages under /app/[chatbot]: the signed-in user and the chatbot at that
 * address. Someone who doesn't manage it gets the not-found page, exactly as
 * if it didn't exist.
 */
export async function requireChatbot(slug: string): Promise<ChatbotContext> {
  const user = await requireUser();
  const chatbot = await chatbotBySlug(user.id, decodeSlug(slug));
  if (!chatbot) notFound();
  return { user, chatbot };
}

export type Authorized = { ok: true; ctx: ChatbotContext } | { ok: false; error: string; status: number };

const DENIED: Record<Permission, string> = {
  "inbox.reply": "You can't answer this chatbot's conversations.",
  "sources.manage": "Only the owner and admins can change the knowledge base.",
  "settings.manage": "Only the owner and admins can change the chatbot.",
  "managers.manage": "Only the owner and admins can change who manages the chatbot.",
  "chatbot.delete": "Only the chatbot's owner can do that.",
};

/**
 * For server actions and route handlers: checks that the signed-in user
 * manages the chatbot and, optionally, that their role allows `permission`.
 */
export async function authorize(chatbotId: unknown, permission?: Permission): Promise<Authorized> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again.", status: 401 };
  if (typeof chatbotId !== "string") return { ok: false, error: "Chatbot not found.", status: 404 };
  const chatbot = await chatbotById(session.user.id, chatbotId);
  if (!chatbot) return { ok: false, error: "Chatbot not found, or you no longer manage it.", status: 404 };
  if (permission && !can(chatbot.role, permission)) return { ok: false, error: DENIED[permission], status: 403 };
  return { ok: true, ctx: { user: session.user, chatbot } };
}

export type ChatbotSummary = {
  id: string;
  slug: string;
  name: string;
  role: Role;
  image: string | null;
  face: number;
  accentColor: string;
  /** Conversations waiting for a person. */
  waiting: number;
};

/** Every chatbot the user manages, in the order they got them. */
export const listChatbots = cache(async (userId: string): Promise<ChatbotSummary[]> => {
  const { chatbots: c, managers: m, conversations: k } = schema;
  const rows = await db
    .select({ id: c.id, slug: c.slug, name: c.name, role: m.role, image: c.image, face: c.face, accentColor: c.accentColor })
    .from(m)
    .innerJoin(c, eq(c.id, m.chatbotId))
    .where(eq(m.userId, userId))
    .orderBy(asc(m.createdAt));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const waiting = await db
    .select({ id: k.chatbotId, n: count() })
    .from(k)
    .where(and(inArray(k.chatbotId, ids), eq(k.status, "handoff")))
    .groupBy(k.chatbotId);
  const waitingBy = new Map(waiting.map((w) => [w.id, Number(w.n)]));
  return rows.map((r) => ({ ...r, role: toRole(r.role), waiting: waitingBy.get(r.id) ?? 0 }));
});

/** The chatbot meant by a link that doesn't say which: the one opened last, else the first one. Null when there is none. */
export async function lastChatbot(userId: string) {
  const chatbots = await listChatbots(userId);
  const last = (await cookies()).get(LAST_CHATBOT_COOKIE)?.value;
  return chatbots.find((c) => c.slug === last) ?? chatbots[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Creating and deleting                                               */
/* ------------------------------------------------------------------ */

export const CHATBOT_NAME_MAX = 60;

/** A free address for a new chatbot: its name when nobody has it, otherwise the name plus a short suffix. */
async function uniqueSlug(name: string) {
  const base = slugify(name) || "chatbot";
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = attempt === 0 && !RESERVED_SLUGS.has(base) ? base : `${base}-${randomSuffix(attempt < 3 ? 4 : 8)}`;
    const taken = await db.query.chatbots.findFirst({ where: eq(schema.chatbots.slug, candidate), columns: { id: true } });
    if (!taken) return candidate;
  }
  throw new Error("Could not find a free address for the chatbot");
}

/** How a person's next chatbot will look: a colour and a face that none of their chatbots has yet. */
export async function nextLook(userId: string) {
  const chatbots = await listChatbots(userId);
  return { accentColor: nextAccent(chatbots.map((c) => c.accentColor)), face: nextFace(chatbots.map((c) => c.face)) };
}

/** Creates a chatbot owned by `userId`. */
export async function createChatbot(userId: string, { name, face }: { name: string; face?: number }) {
  const [slug, look] = await Promise.all([uniqueSlug(name), nextLook(userId)]);
  return db.transaction(async (tx) => {
    const [chatbot] = await tx
      .insert(schema.chatbots)
      .values({ name, slug, publicKey: generatePublicKey(), accentColor: look.accentColor, face: face ?? look.face })
      .returning();
    await tx.insert(schema.managers).values({ chatbotId: chatbot.id, userId, role: "owner" });
    return chatbot;
  });
}

/** Deletes a chatbot and everything it has (the database cascades), plus its uploaded files. */
export async function deleteChatbotData(chatbotId: string) {
  const [gone] = await db.delete(schema.chatbots).where(eq(schema.chatbots.id, chatbotId)).returning({ image: schema.chatbots.image });
  await removeStoredPicture(gone?.image);
  const dir = path.resolve(env.uploadDir, chatbotId);
  if (dir.startsWith(path.resolve(env.uploadDir) + path.sep)) await rm(dir, { recursive: true, force: true }).catch(() => {});
}
