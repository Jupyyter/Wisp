import { handleChat } from "@/lib/ai/chat";
import { authorize } from "@/lib/projects";

/** Dashboard playground chat (session-authenticated): POST { projectId, message, conversationId? } */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    projectId?: string;
    message?: string;
    conversationId?: string | null;
  } | null;
  const auth = await authorize(body?.projectId);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (!body?.message) return Response.json({ error: "message is required" }, { status: 400 });

  return handleChat({
    bot: auth.ctx.bot,
    workspaceId: auth.ctx.project.id,
    channel: "playground",
    userId: auth.ctx.user.id,
    conversationId: body.conversationId ?? null,
    message: body.message,
  });
}
