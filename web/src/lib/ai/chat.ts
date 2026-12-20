import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Chatbot, Citation } from "@/lib/db/schema";
import { checkMessageQuota } from "@/lib/billing";
import { notifyHandoff } from "@/lib/notifications";
import { retrieve } from "./retrieval";
import { excerptFor } from "@/lib/passage";
import { streamAnswer, type ChatEvent, type HistoryMessage } from "./llm";

export type ChatRequest = {
  chatbot: Chatbot;
  channel: "widget" | "playground" | "api";
  conversationId?: string | null;
  visitorId?: string | null;
  /** The signed-in manager, for playground chats (limit messages are worded for them). */
  userId?: string | null;
  message: string;
};

type SseEvent =
  | { event: "meta"; data: { conversationId: string; userMessageId: string } }
  | { event: "citations"; data: Citation[] }
  | { event: "delta"; data: { text: string } }
  | { event: "handoff"; data: { reason?: string } }
  | { event: "done"; data: { messageId: string | null; usage?: ChatEvent & { type: "done" } } }
  | { event: "error"; data: { message: string } };

function sse(e: SseEvent) {
  return `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`;
}

/**
 * Core chat pipeline shared by the dashboard playground, the public API and
 * the widget:
 *   1. load or create the conversation
 *   2. persist the user message
 *   3. retrieve relevant chunks (RAG)
 *   4. stream the model's answer as Server-Sent Events
 *   5. persist the assistant message with citations + usage
 */
export async function handleChat(req: ChatRequest): Promise<Response> {
  const message = req.message.trim().slice(0, 4000);
  if (!message) return Response.json({ error: "Empty message" }, { status: 400 });

  const { chatbot } = req;

  // Messages count against the plan of the chatbot's owner.
  const quotaError = await checkMessageQuota(chatbot.id, req.userId);
  if (quotaError) {
    // Plan details are for the people who manage it; visitors get a neutral message.
    const error = req.channel === "playground" ? quotaError : "This chatbot has reached its monthly message limit. Please try again later.";
    return Response.json({ error, code: "quota" }, { status: 429 });
  }

  // 1. conversation
  let conversation = req.conversationId
    ? await db.query.conversations.findFirst({
        where: and(
          eq(schema.conversations.id, req.conversationId),
          eq(schema.conversations.chatbotId, chatbot.id),
        ),
      })
    : undefined;

  if (!conversation) {
    [conversation] = await db
      .insert(schema.conversations)
      .values({
        chatbotId: chatbot.id,
        channel: req.channel,
        visitorId: req.visitorId ?? null,
        title: message.slice(0, 80),
      })
      .returning();
  }
  const conversationId = conversation.id;
  const firstHandoff = conversation.handoffAt;

  // 2. user message
  const [userMessage] = await db
    .insert(schema.messages)
    .values({ conversationId, role: "user", content: message })
    .returning();

  await db
    .update(schema.conversations)
    .set({ lastMessageAt: new Date() })
    .where(eq(schema.conversations.id, conversationId));

  const encoder = new TextEncoder();
  const inHandoff = conversation.status === "handoff";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: SseEvent) => controller.enqueue(encoder.encode(sse(e)));
      send({ event: "meta", data: { conversationId, userMessageId: userMessage.id } });

      try {
        // While a person is handling the conversation the chatbot stays quiet.
        if (inHandoff) {
          send({ event: "handoff", data: { reason: "A team member is handling this conversation." } });
          send({ event: "done", data: { messageId: null } });
          return; // `finally` closes the stream
        }

        // 3. retrieval
        const context = await retrieve(chatbot.id, message, 6);
        const citations: Citation[] = context.map((c) => ({
          chunkId: c.chunkId,
          sourceId: c.sourceId,
          sourceName: c.sourceName,
          score: Number(c.score.toFixed(3)),
          excerpt: excerptFor(c.content, message),
          page: c.page,
        }));
        // The playground shows each passage whole, as the model gets it; everyone else gets the excerpt.
        send({ event: "citations", data: req.channel === "playground" ? citations.map((c, i) => ({ ...c, content: context[i].content })) : citations });

        // history (last messages, excluding the one we just stored)
        const previous = await db.query.messages.findMany({
          where: eq(schema.messages.conversationId, conversationId),
          orderBy: [asc(schema.messages.createdAt)],
          limit: 20,
        });
        const history: HistoryMessage[] = previous
          .filter((m) => m.id !== userMessage.id && (m.role === "user" || m.role === "assistant" || m.role === "agent"))
          .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }));

        // 4. stream
        let answer = "";
        let handoff: { reason?: string } | null = null;
        let usage: { inputTokens?: number; outputTokens?: number; model?: string } = {};

        for await (const ev of streamAnswer({ chatbot, history, question: message, context })) {
          if (ev.type === "delta") {
            answer += ev.text;
            send({ event: "delta", data: { text: ev.text } });
          } else if (ev.type === "handoff") {
            handoff = { reason: ev.reason };
            send({ event: "handoff", data: { reason: ev.reason } });
          } else if (ev.type === "done") {
            usage = ev.usage;
          } else if (ev.type === "error") {
            // Configuration details are for the people who manage it, not for visitors of the widget.
            console.error(`[wisp] chat failed (${req.channel}): ${ev.message}`);
            send({
              event: "error",
              data: { message: req.channel === "playground" ? ev.message : "The assistant is temporarily unavailable. Please try again later." },
            });
          }
        }

        // 5. persist
        let assistantId: string | null = null;
        if (answer.trim()) {
          const [saved] = await db
            .insert(schema.messages)
            .values({
              conversationId,
              role: "assistant",
              content: answer,
              citations: citations.slice(0, 6),
              usage,
            })
            .returning();
          assistantId = saved.id;
        }
        if (handoff && chatbot.handoffEnabled) {
          const now = new Date();
          await db
            .update(schema.conversations)
            .set({ status: "handoff", lastMessageAt: now, handoffAt: firstHandoff ?? now })
            .where(eq(schema.conversations.id, conversationId));
          // Tell its managers by email (best effort; never blocks or fails the chat).
          void notifyHandoff({ chatbot, conversationId, question: message, reason: handoff.reason }).catch((err) =>
            console.error("[wisp] handoff email failed:", err),
          );
        } else {
          await db
            .update(schema.conversations)
            .set({ lastMessageAt: new Date() })
            .where(eq(schema.conversations.id, conversationId));
        }

        send({ event: "done", data: { messageId: assistantId } });
      } catch (err) {
        console.error(`[wisp] chat pipeline error (${req.channel}):`, err);
        const detail = err instanceof Error ? err.message : "Unexpected error";
        send({
          event: "error",
          data: { message: req.channel === "playground" ? detail : "The assistant is temporarily unavailable. Please try again later." },
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
