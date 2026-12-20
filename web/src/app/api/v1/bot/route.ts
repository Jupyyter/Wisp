import { env } from "@/lib/env";
import { corsHeaders, resolvePublicContext, withCors } from "@/lib/public-auth";

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

/** GET /api/v1/bot — how a chatbot looks and greets, for its public key. */
export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const ctx = await resolvePublicContext(req);
  if (!ctx) return withCors(Response.json({ error: "invalid or missing key" }, { status: 401 }), corsHeaders(origin));
  const { chatbot } = ctx;
  return withCors(
    Response.json({
      name: chatbot.name,
      // Its picture, or null: then it is drawn with face number `face` (see lib/faces.ts).
      image: chatbot.image && new URL(chatbot.image, env.appUrl).href,
      face: chatbot.face,
      greeting: chatbot.greeting,
      accentColor: chatbot.accentColor,
      handoffEnabled: chatbot.handoffEnabled,
    }),
    corsHeaders(origin, chatbot),
  );
}
