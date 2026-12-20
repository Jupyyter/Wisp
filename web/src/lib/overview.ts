import "server-only";
import { and, count, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** Days shown on the home page, and questions per chatbot. */
const DAYS = 30;
const QUESTIONS = 3;

export type Overview = {
  /** Sources by what is going on with them. */
  sources: { ready: number; reading: number; failed: number };
  /** Chats on the website and over the API per day, oldest first (in UTC, like the timestamps in the database). */
  days: { date: string; n: number }[];
  /** What is on top of its inbox, at most three: the last words of the people who are waiting, else the last questions customers asked. */
  questions: { text: string; at: string }[];
};

/** What the home page says about each chatbot, by its id. */
export async function overviewOf(ids: string[]): Promise<Map<string, Overview>> {
  if (ids.length === 0) return new Map();
  const { sources: s, conversations: k, messages: m, chatbots: c } = schema;
  const day = sql<string>`to_char(${k.createdAt}, 'YYYY-MM-DD')`;

  const [sources, chats, questions] = await Promise.all([
    db.select({ id: s.chatbotId, status: s.status, n: count() }).from(s).where(inArray(s.chatbotId, ids)).groupBy(s.chatbotId, s.status),
    db
      .select({ id: k.chatbotId, day, n: count() })
      .from(k)
      .where(and(inArray(k.chatbotId, ids), sql`${k.createdAt} >= now() - make_interval(days => ${DAYS})`, ne(k.channel, "playground")))
      .groupBy(k.chatbotId, day),
    // Times are stored in UTC without saying so, so the zone is added here: read as they are, they would be taken for local time.
    db.execute<{ id: string; text: string; at: string; waiting: boolean }>(sql`
      select c.id, q.text, q.at, q.waiting
      from ${c} c
      join lateral (
        select left(u.content, 200) as text, to_char(u.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at, k.status = 'handoff' as waiting
        from ${k} k
        join lateral (
          select m.content, m.created_at from ${m} m
          where m.conversation_id = k.id and m.role = 'user'
          order by m.created_at desc limit 1
        ) u on true
        where k.chatbot_id = c.id and (k.status = 'handoff' or k.channel <> 'playground')
        order by (k.status = 'handoff') desc, k.last_message_at desc
        limit 12
      ) q on true
      where ${inArray(sql`c.id`, ids)}`),
  ]);

  const today = new Date();
  const dates = Array.from({ length: DAYS }, (_, i) =>
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (DAYS - 1 - i))).toISOString().slice(0, 10),
  );
  const perDay = new Map(chats.map((r) => [`${r.id} ${r.day}`, Number(r.n)]));

  return new Map(
    ids.map((id) => {
      const asked = questions.rows.filter((q) => q.id === id);
      const waiting = asked.filter((q) => q.waiting);
      // The same question asked again is not news.
      const news = (waiting.length > 0 ? waiting : asked).filter((q, i, all) => all.findIndex((other) => other.text === q.text) === i).slice(0, QUESTIONS);
      const has = (...status: string[]) => sources.reduce((sum, r) => sum + (r.id === id && status.includes(r.status) ? Number(r.n) : 0), 0);
      return [
        id,
        {
          sources: { ready: has("ready"), reading: has("queued", "processing"), failed: has("failed") },
          days: dates.map((date) => ({ date, n: perDay.get(`${id} ${date}`) ?? 0 })),
          questions: news.map(({ text, at }) => ({ text, at })),
        },
      ];
    }),
  );
}
