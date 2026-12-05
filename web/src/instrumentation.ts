/**
 * Runs once when the server starts: prints the effective configuration so it
 * is obvious which AI provider / model the app is really using.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { configSummary, configWarnings } = await import("@/lib/env");
  const c = configSummary();
  console.log(
    `[wisp] AI: ${c.aiProvider}${c.aiProvider === "mock" ? "" : ` (${c.chatModel})`} · embeddings: ${c.embeddingProvider}${
      c.embeddingProvider === "mock" ? "" : ` (${c.embeddingModel})`
    } · email: ${c.email} · billing: ${c.billing} · url: ${c.appUrl}`,
  );
  for (const w of configWarnings()) console.warn(`[wisp] WARNING: ${w}`);
}
