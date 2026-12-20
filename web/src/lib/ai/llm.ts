import { streamText, tool, stepCountIs, type ModelMessage } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { env } from "@/lib/env";
import type { Chatbot } from "@/lib/db/schema";
import type { RetrievedChunk } from "./retrieval";

export type ChatEvent =
  | { type: "delta"; text: string }
  | { type: "handoff"; reason?: string }
  | { type: "done"; usage: { inputTokens?: number; outputTokens?: number; model: string } }
  | { type: "error"; message: string };

export type HistoryMessage = { role: "user" | "assistant"; content: string };

export function resolveModelName() {
  return env.chatModel;
}

function buildSystemPrompt(chatbot: Chatbot, context: RetrievedChunk[]) {
  const ctx = context.length
    ? context
        .map(
          (c, i) =>
            `[${i + 1}] (source: ${c.sourceName}${c.page ? `, page ${c.page}` : ""})\n${c.content}`,
        )
        .join("\n\n")
    : "(no relevant documents were found)";

  return `${chatbot.systemPrompt}

Rules:
- Use ONLY the context below. If it does not answer the question, say so plainly.
- Cite the sources you used by their number in square brackets, e.g. [1].
- Keep answers short and formatted with plain text or simple markdown.
${chatbot.handoffEnabled ? "- If the user explicitly asks for a human/agent/person, or you cannot help, call the request_human tool." : ""}

Context:
${ctx}`;
}

/**
 * Streams an answer for the given question. Provider-agnostic: emits a small
 * event vocabulary that both the dashboard and the widget understand.
 */
export async function* streamAnswer(args: {
  chatbot: Chatbot;
  history: HistoryMessage[];
  question: string;
  context: RetrievedChunk[];
}): AsyncGenerator<ChatEvent> {
  const provider = env.aiProvider;
  if (provider === "mock") {
    yield* mockAnswer(args);
    return;
  }

  const modelName = env.chatModel;
  const model =
    provider === "openai"
      ? createOpenAI({ apiKey: env.openaiApiKey || "not-needed", baseURL: env.openaiBaseUrl || undefined })(modelName)
      : createAnthropic({ apiKey: env.anthropicApiKey, baseURL: env.anthropicBaseUrl || undefined })(modelName);

  const messages: ModelMessage[] = [
    ...args.history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: args.question },
  ];

  let handoff: { reason?: string } | null = null;

  const result = streamText({
    model,
    system: buildSystemPrompt(args.chatbot, args.context),
    messages,
    tools: args.chatbot.handoffEnabled
      ? {
          request_human: tool({
            description:
              "Escalate the conversation to a human agent when the user asks for one or the question cannot be answered from the context.",
            inputSchema: z.object({
              reason: z.string().describe("One sentence explaining why a human is needed."),
            }),
            execute: async ({ reason }) => {
              handoff = { reason };
              return { ok: true };
            },
          }),
        }
      : undefined,
    stopWhen: stepCountIs(2),
  });

  try {
    for await (const part of result.fullStream) {
      if (part.type === "text-delta") {
        yield { type: "delta", text: part.text };
      } else if (part.type === "error") {
        yield { type: "error", message: describeProviderError(part.error, provider, modelName) };
        return;
      }
    }
  } catch (err) {
    yield { type: "error", message: describeProviderError(err, provider, modelName) };
    return;
  }

  if (handoff) yield { type: "handoff", ...(handoff as { reason?: string }) };

  const usage = await result.totalUsage;
  yield {
    type: "done",
    usage: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      model: modelName,
    },
  };
}

/** Turns a provider failure into a message that says what to fix. Shown to dashboard users only. */
export function describeProviderError(err: unknown, provider: string, model: string): string {
  const status = (err as { statusCode?: number } | null)?.statusCode;
  const detail = err instanceof Error ? err.message : String(err);
  const name = provider === "anthropic" ? "Anthropic" : "OpenAI";
  const keyVar = provider === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY";
  if (status === 401 || status === 403) {
    return `${name} rejected the API key (HTTP ${status}). Check ${keyVar} in .env, then restart the server.`;
  }
  if (status === 404) {
    return `${name} does not recognise the model "${model}". Set CHAT_MODEL in .env to a model id from ${name}'s models page, then restart.`;
  }
  if (status === 429) return `${name} rate or credit limit reached (HTTP 429): ${detail}`;
  if (status && status >= 500) return `${name} is having problems right now (HTTP ${status}). Try again in a moment.`;
  return `${name} request failed${status ? ` (HTTP ${status})` : ""}: ${detail}`;
}

/* ------------------------------------------------------------------ */
/* Mock provider: makes the product demo-able with no API key.          */
/* ------------------------------------------------------------------ */

const HANDOFF_WORDS = ["human", "agent", "person", "someone", "operator", "representative"];
/** Below this cosine similarity the mock bot abstains instead of quoting noise. */
const MOCK_MIN_SCORE = 0.07;

/** Picks the sentences of a chunk that overlap most with the question (extractive answer). */
function extractiveAnswer(question: string, chunk: string, maxSentences = 3) {
  const qTokens = new Set(tokenizeWords(question));
  const sentences = chunk
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const scored = sentences.map((text, i) => ({
    i,
    text,
    score: tokenizeWords(text).filter((t) => qTokens.has(t)).length,
  }));
  const best = scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, maxSentences)
    .sort((a, b) => a.i - b.i);
  const picked = best.length ? best : scored.slice(0, 2);
  return picked.map((x) => x.text).join(" ").slice(0, 600);
}

function tokenizeWords(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((t) => t.length > 2);
}

async function* mockAnswer(args: {
  chatbot: Chatbot;
  question: string;
  context: RetrievedChunk[];
}): AsyncGenerator<ChatEvent> {
  const q = args.question.toLowerCase();
  const wantsHuman = args.chatbot.handoffEnabled && HANDOFF_WORDS.some((w) => q.includes(w));
  const relevant = args.context.filter((c) => c.score >= MOCK_MIN_SCORE);

  let text: string;
  if (wantsHuman) {
    text = "Of course. I'm connecting you with a member of the team now. They will reply right here in this chat.";
  } else if (relevant.length === 0) {
    text =
      "I couldn't find anything about that in the knowledge base. Try rephrasing, or ask to talk to a human and the team will follow up.";
  } else {
    const best = relevant[0];
    const answer = extractiveAnswer(args.question, best.content);
    const more = relevant.length > 1 ? ` Related details are in [2]${relevant.length > 2 ? " and [3]" : ""}.` : "";
    text = `${answer} [1]${more}\n\n(Mock answer from ${best.sourceName}${best.page ? `, page ${best.page}` : ""}. Set \`AI_PROVIDER=openai\` or \`anthropic\` in .env for real responses.)`;
  }

  // Simulate token streaming so the UI's streaming code path is exercised.
  const words = text.split(/(\s+)/);
  for (const w of words) {
    if (!w) continue;
    yield { type: "delta", text: w };
    await new Promise((r) => setTimeout(r, 12));
  }
  if (wantsHuman) yield { type: "handoff", reason: "User asked for a human." };
  yield {
    type: "done",
    usage: { inputTokens: 0, outputTokens: words.length, model: "mock" },
  };
}
