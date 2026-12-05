import { handleChat } from "@/lib/ai/chat";
import { corsHeaders, resolvePublicContext, withCors } from "@/lib/public-auth";

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

/**
 * POST /api/v1/chat
 * Headers: X-Bot-Key (widget) or Authorization: Bearer wsp_sk_... (API)
 * Body: { message: string, conversationId?: string, visitorId?: string }
 * Response: text/event-stream with meta | citations | delta | handoff | done | error events.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const ctx = await resolvePublicContext(req);
  if (!ctx) return withCors(Response.json({ error: "invalid or missing key" }, { status: 401 }), corsHeaders(origin));

  const body = (await req.json().catch(() => null)) as {
    message?: string;
    conversationId?: string | null;
    visitorId?: string | null;
  } | null;
  if (!body?.message) {
    return withCors(Response.json({ error: "message is required" }, { status: 400 }), corsHeaders(origin, ctx.bot));
  }

  const res = await handleChat({
    bot: ctx.bot,
    workspaceId: ctx.workspaceId,
    plan: ctx.plan,
    channel: ctx.via === "api-key" ? "api" : "widget",
    conversationId: body.conversationId ?? null,
    visitorId: body.visitorId ?? null,
    message: body.message,
  });
  return withCors(res, corsHeaders(origin, ctx.bot));
}
