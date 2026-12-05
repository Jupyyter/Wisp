import { handleChat } from "@/lib/ai/chat";
import { getContext } from "@/lib/session";

/** Dashboard playground chat (session-authenticated). */
export async function POST(req: Request) {
  const ctx = await getContext();
  if (!ctx) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as {
    message?: string;
    conversationId?: string | null;
  } | null;
  if (!body?.message) return Response.json({ error: "message is required" }, { status: 400 });

  return handleChat({
    bot: ctx.bot,
    workspaceId: ctx.workspace.id,
    plan: ctx.workspace.plan,
    channel: "playground",
    conversationId: body.conversationId ?? null,
    message: body.message,
  });
}
