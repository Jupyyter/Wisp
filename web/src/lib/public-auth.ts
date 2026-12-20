import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hashApiKey } from "@/lib/ids";

export type PublicContext = {
  chatbot: schema.Chatbot;
  via: "public-key" | "api-key";
};

/**
 * Resolves the caller of the public API.
 *   - Widget / browser: `X-Bot-Key: wsp_pk_...` (public, read-only chat access)
 *   - Server-to-server: `Authorization: Bearer wsp_sk_...`
 */
export async function resolvePublicContext(req: Request): Promise<PublicContext | null> {
  const authz = req.headers.get("authorization") ?? "";
  if (authz.toLowerCase().startsWith("bearer ")) {
    const key = authz.slice(7).trim();
    if (key.startsWith("wsp_sk_")) {
      const row = await db.query.apiKeys.findFirst({ where: eq(schema.apiKeys.keyHash, hashApiKey(key)) });
      if (!row) return null;
      const chatbot = await db.query.chatbots.findFirst({ where: eq(schema.chatbots.id, row.chatbotId) });
      if (!chatbot) return null;
      void db
        .update(schema.apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(schema.apiKeys.id, row.id))
        .then(
          () => {},
          () => {},
        );
      return { chatbot, via: "api-key" };
    }
  }

  const pk = req.headers.get("x-bot-key") ?? new URL(req.url).searchParams.get("key") ?? "";
  if (pk.startsWith("wsp_pk_")) {
    const chatbot = await db.query.chatbots.findFirst({ where: eq(schema.chatbots.publicKey, pk) });
    return chatbot ? { chatbot, via: "public-key" } : null;
  }
  return null;
}

/** CORS headers for the public API (the widget runs on customers' domains). */
export function corsHeaders(origin: string | null, chatbot?: schema.Chatbot) {
  const allowed = chatbot?.allowedOrigins
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin =
    !allowed || allowed.length === 0 ? "*" : origin && allowed.includes(origin) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Bot-Key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function withCors(res: Response, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
  return res;
}
