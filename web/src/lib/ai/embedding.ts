import { embed } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { env } from "@/lib/env";
import { mockEmbed } from "./mock-embedding";

/** Configuration handed to the worker inside each job so both sides agree. */
export function embeddingConfig() {
  return {
    provider: env.embeddingProvider,
    model: env.embeddingModel,
    dimensions: env.embeddingDimensions,
  };
}

/** Embeds a single query string with the configured provider. */
export async function embedQuery(text: string): Promise<number[]> {
  const cfg = embeddingConfig();
  if (cfg.provider === "mock") return mockEmbed(text, cfg.dimensions);

  if (!env.openaiApiKey && !env.openaiBaseUrl) {
    throw new Error(
      "EMBEDDING_PROVIDER=openai but OPENAI_API_KEY is not set. Set the key or use EMBEDDING_PROVIDER=mock.",
    );
  }
  const openai = createOpenAI({ apiKey: env.openaiApiKey, baseURL: env.openaiBaseUrl || undefined });
  const { embedding } = await embed({
    model: openai.textEmbeddingModel(cfg.model),
    value: text,
  });
  return embedding;
}
