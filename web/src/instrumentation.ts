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
    } · email: ${c.email} · sign-in: ${c.signIn} · billing: ${c.billing} · url: ${c.appUrl}`,
  );
  for (const w of configWarnings()) console.warn(`[wisp] WARNING: ${w}`);

  // Plans granted without payment by demo billing end when demo billing does.
  try {
    const { reconcileDemoPlans } = await import("@/lib/billing");
    const n = await reconcileDemoPlans();
    if (n > 0) console.log(`[wisp] billing: ${n} workspace${n > 1 ? "s" : ""} on a demo Pro plan moved back to Free (upgrades now go through Stripe)`);
  } catch {
    // The database may not be reachable yet (first start, migrations pending); nothing to reconcile then.
  }
}
