import { and, asc, eq, gt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { corsHeaders, resolvePublicContext, withCors } from "@/lib/public-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

/**
 * GET /api/v1/conversations/:id?after=<ISO date>
 * Used by the widget to poll for human-agent replies after a handoff.
 */
export async function GET(req: Request, ctx: Ctx) {
  const origin = req.headers.get("origin");
  const pub = await resolvePublicContext(req);
  if (!pub) return withCors(Response.json({ error: "invalid or missing key" }, { status: 401 }), corsHeaders(origin));

  const { id } = await ctx.params;
  const conversation = await db.query.conversations.findFirst({
    where: and(eq(schema.conversations.id, id), eq(schema.conversations.chatbotId, pub.chatbot.id)),
  });
  if (!conversation) return withCors(Response.json({ error: "not found" }, { status: 404 }), corsHeaders(origin, pub.chatbot));

  const afterParam = new URL(req.url).searchParams.get("after");
  const after = afterParam ? new Date(afterParam) : null;

  const rows = await db.query.messages.findMany({
    where: after && !isNaN(after.getTime())
      ? and(eq(schema.messages.conversationId, id), gt(schema.messages.createdAt, after))
      : eq(schema.messages.conversationId, id),
    orderBy: [asc(schema.messages.createdAt)],
    limit: 100,
  });

  return withCors(
    Response.json({
      conversation: { id: conversation.id, status: conversation.status },
      // `citations` are the passages an assistant message was answered from, in the
      // order the answer numbers them ([1] is the first). Empty for other roles.
      messages: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt, citations: m.citations ?? [] })),
    }),
    corsHeaders(origin, pub.chatbot),
  );
}
