import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";

export type SourceRow = {
  id: string;
  type: string;
  name: string;
  url: string | null;
  status: string;
  error: string | null;
  /** Indexed with a different embedding model than the one configured now, so search ignores it. */
  stale: boolean;
  /** Answers that pointed at this source in the last 30 days. */
  cited: number;
};

/**
 * How often each passage was cited in the last 30 days: the [n] markers in the
 * assistant's answers, matched with the n-th passage it was given — the same
 * reading as citedNumbers() in lib/markdown-lite.ts. Passages that were only
 * retrieved don't count.
 */
async function citations(where: ReturnType<typeof sql>) {
  const { rows } = await db.execute<{ source: string; chunk: string; n: number }>(sql`
    select c.value->>'sourceId' as source, c.value->>'chunkId' as chunk, count(*)::int as n
    from ${schema.messages} m
    join ${schema.conversations} k on k.id = m.conversation_id
    cross join lateral jsonb_array_elements(m.citations) with ordinality as c(value, place)
    where m.role = 'assistant'
      and m.created_at >= now() - interval '30 days'
      and ${where}
      and m.content ~ ('\\[(\\d+\\s*,\\s*)*' || c.place || '(\\s*,\\s*\\d+)*\\]')
    group by 1, 2
  `);
  return rows;
}

export function isStale(source: { status: string; embeddingSpace: string | null }) {
  return source.status === "ready" && source.embeddingSpace !== null && source.embeddingSpace !== env.embeddingSpace;
}

/** A chatbot's sources, newest first, with how often each one was cited. */
export async function listSources(chatbotId: string): Promise<SourceRow[]> {
  const [sources, cited] = await Promise.all([
    db.query.sources.findMany({
      where: eq(schema.sources.chatbotId, chatbotId),
      orderBy: [desc(schema.sources.createdAt)],
      columns: { id: true, type: true, name: true, url: true, status: true, error: true, embeddingSpace: true },
    }),
    citations(sql`k.chatbot_id = ${chatbotId}`),
  ]);
  const bySource = new Map<string, number>();
  for (const c of cited) bySource.set(c.source, (bySource.get(c.source) ?? 0) + c.n);
  return sources.map((s) => ({
    id: s.id,
    type: s.type,
    name: s.name,
    url: s.url,
    status: s.status,
    error: s.error,
    stale: isStale(s),
    cited: bySource.get(s.id) ?? 0,
  }));
}

/** How often each passage of one source was cited, by passage id. */
export async function passageCitations(chatbotId: string, sourceId: string) {
  const rows = await citations(sql`k.chatbot_id = ${chatbotId} and c.value->>'sourceId' = ${sourceId}`);
  return new Map(rows.map((r) => [r.chunk, r.n]));
}

/** The source at the top of the list, which the knowledge base opens with on wide screens. */
export async function firstSourceId(chatbotId: string) {
  const row = await db.query.sources.findFirst({
    where: eq(schema.sources.chatbotId, chatbotId),
    orderBy: [desc(schema.sources.createdAt)],
    columns: { id: true },
  });
  return row?.id ?? null;
}
