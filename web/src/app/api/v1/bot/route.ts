import { corsHeaders, resolvePublicContext, withCors } from "@/lib/public-auth";

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
}

/** GET /api/v1/bot — public widget configuration for a bot key. */
export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const ctx = await resolvePublicContext(req);
  if (!ctx) return withCors(Response.json({ error: "invalid or missing key" }, { status: 401 }), corsHeaders(origin));
  const { bot } = ctx;
  return withCors(
    Response.json({
      name: bot.name,
      greeting: bot.greeting,
      accentColor: bot.accentColor,
      handoffEnabled: bot.handoffEnabled,
    }),
    corsHeaders(origin, bot),
  );
}
