import type { Metadata } from "next";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { Playground } from "@/components/chat/playground";
import { db, schema } from "@/lib/db";
import { requireChatbot } from "@/lib/chatbots";

export const metadata: Metadata = { title: "Playground" };

/** A conversation's title is the first 80 characters of its first message; anything shorter is the whole question. */
const WHOLE = 78;

/** Questions customers asked lately, each once, newest first: better things to try than made-up ones. */
async function recentQuestions(chatbotId: string) {
  const c = schema.conversations;
  const rows = await db
    .select({ title: c.title })
    .from(c)
    .where(and(eq(c.chatbotId, chatbotId), inArray(c.channel, ["widget", "api"]), sql`length(${c.title}) between 8 and ${WHOLE}`))
    .groupBy(c.title)
    .orderBy(desc(sql`max(${c.createdAt})`))
    .limit(5);
  return rows.map((r) => r.title!);
}

export default async function PlaygroundPage({ params }: { params: Promise<{ chatbot: string }> }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  const [sources, questions] = await Promise.all([
    db.query.sources.findMany({
      where: and(eq(schema.sources.chatbotId, chatbot.id), eq(schema.sources.status, "ready")),
      orderBy: [desc(schema.sources.createdAt)],
      columns: { id: true, name: true, type: true },
    }),
    recentQuestions(chatbot.id),
  ]);

  return (
    <Playground
      chatbot={{ id: chatbot.id, name: chatbot.name, greeting: chatbot.greeting, image: chatbot.image, face: chatbot.face, accentColor: chatbot.accentColor }}
      base={`/app/${chatbot.slug}`}
      sources={sources}
      questions={questions}
    />
  );
}
