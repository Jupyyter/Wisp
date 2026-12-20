import "server-only";
import { and, count, desc, eq, lte, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** Conversations shown per status. The newest ones; older conversations stay reachable by their address. */
const PER_STATUS = 100;

export type InboxStatus = "handoff" | "open" | "closed";

export type InboxRow = {
  id: string;
  title: string | null;
  status: string;
  channel: string;
  /** Tells visitors apart (see CustomerAvatar). */
  visitor: string;
  at: string;
  /** The last thing said, and by whom (user | assistant | agent). */
  last: { role: string; text: string } | null;
};

const c = schema.conversations;

/** People waiting for an answer come first, then the most recent. */
const order = [desc(sql`(${c.status} = 'handoff')`), desc(c.lastMessageAt)];

/** A chatbot's conversations with the last message of each, plus how many there are in every status. */
export async function listConversations(chatbotId: string) {
  const ranked = db
    .select({
      id: c.id,
      title: c.title,
      status: c.status,
      channel: c.channel,
      visitorId: c.visitorId,
      lastMessageAt: c.lastMessageAt,
      place: sql<number>`row_number() over (partition by ${c.status} order by ${c.lastMessageAt} desc)`.as("place"),
    })
    .from(c)
    .where(eq(c.chatbotId, chatbotId))
    .as("ranked");
  const last = db
    .select({ role: schema.messages.role, text: sql<string>`left(${schema.messages.content}, 240)`.as("text") })
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, ranked.id))
    .orderBy(desc(schema.messages.createdAt))
    .limit(1)
    .as("last");

  const [rows, byStatus] = await Promise.all([
    db
      .select({ id: ranked.id, title: ranked.title, status: ranked.status, channel: ranked.channel, visitorId: ranked.visitorId, at: ranked.lastMessageAt, role: last.role, text: last.text })
      .from(ranked)
      .leftJoinLateral(last, sql`true`)
      .where(lte(ranked.place, PER_STATUS))
      .orderBy(desc(sql`(${ranked.status} = 'handoff')`), desc(ranked.lastMessageAt)),
    db.select({ status: c.status, n: count() }).from(c).where(eq(c.chatbotId, chatbotId)).groupBy(c.status),
  ]);

  const counts: Record<InboxStatus, number> = { handoff: 0, open: 0, closed: 0 };
  for (const r of byStatus) if (r.status in counts) counts[r.status as InboxStatus] = Number(r.n);
  return {
    counts,
    rows: rows.map(({ visitorId, role, text, at, ...r }): InboxRow => ({ ...r, visitor: visitorId ?? r.id, at: at.toISOString(), last: role && text ? { role, text } : null })),
  };
}

/** The conversation at the top of the list, which the inbox opens with on wide screens. */
export async function firstConversationId(chatbotId: string, status: InboxStatus | null) {
  const [row] = await db
    .select({ id: c.id })
    .from(c)
    .where(status ? and(eq(c.chatbotId, chatbotId), eq(c.status, status)) : eq(c.chatbotId, chatbotId))
    .orderBy(...order)
    .limit(1);
  return row?.id ?? null;
}

export function toInboxStatus(value: unknown): InboxStatus | null {
  return value === "handoff" || value === "open" || value === "closed" ? value : null;
}
