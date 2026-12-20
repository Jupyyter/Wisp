import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ConversationView } from "@/components/app/conversation-view";
import { db, schema } from "@/lib/db";
import type { Chatbot } from "@/lib/db/schema";

/** Loads one conversation of a chatbot and shows it: the inbox's right pane. */
export async function ConversationDetail({ chatbot, base, id, className }: { chatbot: Chatbot; base: string; id: string; className?: string }) {
  const [conversation, messages] = await Promise.all([
    db.query.conversations.findFirst({
      where: and(eq(schema.conversations.id, id), eq(schema.conversations.chatbotId, chatbot.id)),
    }),
    db.query.messages.findMany({
      where: eq(schema.messages.conversationId, id),
      orderBy: [asc(schema.messages.createdAt)],
    }),
  ]);
  if (!conversation) notFound();

  return (
    <ConversationView
      // A half-written reply belongs to its own conversation.
      key={conversation.id}
      className={className}
      base={base}
      chatbot={{ name: chatbot.name, image: chatbot.image, face: chatbot.face, accentColor: chatbot.accentColor }}
      conversation={{
        id: conversation.id,
        title: conversation.title,
        status: conversation.status,
        channel: conversation.channel,
        visitorId: conversation.visitorId,
        createdAt: conversation.createdAt.toISOString(),
      }}
      messages={messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: m.citations ?? [],
        createdAt: m.createdAt.toISOString(),
      }))}
    />
  );
}
