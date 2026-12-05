import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hashApiKey } from "@/lib/ids";

export type PublicContext = {
  bot: typeof schema.bots.$inferSelect;
  workspaceId: string;
  plan: string;
  via: "public-key" | "api-key";
};

async function workspacePlan(workspaceId: string) {
  const ws = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.id, workspaceId),
    columns: { plan: true },
  });
  return ws?.plan ?? "free";
}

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
      const bot = await db.query.bots.findFirst({ where: eq(schema.bots.workspaceId, row.workspaceId) });
      if (!bot) return null;
      void db
        .update(schema.apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(schema.apiKeys.id, row.id))
        .then(
          () => {},
          () => {},
        );
      return { bot, workspaceId: row.workspaceId, plan: await workspacePlan(row.workspaceId), via: "api-key" };
    }
  }

  const pk = req.headers.get("x-bot-key") ?? new URL(req.url).searchParams.get("key") ?? "";
  if (pk.startsWith("wsp_pk_")) {
    const bot = await db.query.bots.findFirst({ where: eq(schema.bots.publicKey, pk) });
    if (!bot) return null;
    return { bot, workspaceId: bot.workspaceId, plan: await workspacePlan(bot.workspaceId), via: "public-key" };
  }
  return null;
}

/** CORS headers for the public API (the widget runs on customers' domains). */
export function corsHeaders(origin: string | null, bot?: typeof schema.bots.$inferSelect) {
  const allowed = bot?.allowedOrigins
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
