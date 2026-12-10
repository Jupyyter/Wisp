/**
 * Central place for environment configuration.
 *
 * All values come from ONE file: the `.env` next to docker-compose.yml.
 * Docker passes it to the containers (env_file) and the npm scripts load it
 * through scripts/with-env.mjs, so both ways of running the app agree.
 *
 * Everything is read lazily (getters) so build steps and CLIs can import
 * modules without a full environment.
 */

export type AiProvider = "openai" | "anthropic" | "mock";
export type EmbeddingProvider = "openai" | "mock";
export type SocialProvider = "google" | "github";

function raw(name: string): string {
  // Trim and strip accidental wrapping quotes/backticks ("anthropic", `anthropic`).
  return (process.env[name] ?? "").trim().replace(/^(["'`])(.*)\1$/, "$2").trim();
}

function str(name: string, fallback: string): string {
  return raw(name) || fallback;
}

/** Default chat models when CHAT_MODEL is not set. Model ids change over time — set CHAT_MODEL explicitly. */
export const DEFAULT_CHAT_MODELS: Record<Exclude<AiProvider, "mock">, string> = {
  openai: "gpt-4.1-mini",
  anthropic: "claude-haiku-5-5",
};

export const env = {
  get databaseUrl() {
    return str("DATABASE_URL", "postgres://wisp:wisp@localhost:5432/wisp");
  },
  get appUrl() {
    return str("APP_URL", "http://localhost:3000").replace(/\/+$/, "");
  },
  get authSecret() {
    return str("BETTER_AUTH_SECRET", "dev-only-secret-change-me-in-production");
  },
  /** Shared secret between the Next.js app and the Go worker. */
  get workerSecret() {
    return str("WORKER_SECRET", "dev-worker-secret");
  },
  get uploadDir() {
    return str("UPLOAD_DIR", "./data/uploads");
  },

  /* ------------------------------- AI -------------------------------- */

  get openaiApiKey() {
    return raw("OPENAI_API_KEY");
  },
  get anthropicApiKey() {
    return raw("ANTHROPIC_API_KEY");
  },
  /** Optional: point at a proxy, gateway or OpenAI-compatible server (Ollama, LM Studio…). */
  get openaiBaseUrl() {
    return raw("OPENAI_BASE_URL");
  },
  get anthropicBaseUrl() {
    return raw("ANTHROPIC_BASE_URL");
  },

  /**
   * Which LLM answers chat questions.
   * AI_PROVIDER = anthropic | openai | mock | auto (default).
   * `auto` picks the provider you have a key for, so adding a key is enough.
   */
  get aiProvider(): AiProvider {
    const v = raw("AI_PROVIDER").toLowerCase();
    if (v === "anthropic" || v === "openai" || v === "mock") return v;
    if (this.anthropicApiKey) return "anthropic";
    if (this.openaiApiKey) return "openai";
    return "mock";
  },
  get chatModel(): string {
    const provider = this.aiProvider;
    if (provider === "mock") return "mock";
    return raw("CHAT_MODEL") || DEFAULT_CHAT_MODELS[provider];
  },

  /**
   * Which provider produces embeddings. Explicit on purpose (no auto): switching
   * changes the vector space and existing sources must be re-indexed.
   */
  get embeddingProvider(): EmbeddingProvider {
    return raw("EMBEDDING_PROVIDER").toLowerCase() === "openai" ? "openai" : "mock";
  },
  get embeddingModel() {
    return str("EMBEDDING_MODEL", "text-embedding-3-small");
  },
  get embeddingDimensions() {
    return Number(str("EMBEDDING_DIMENSIONS", "1536"));
  },
  /** Identifies the vector space a chunk was embedded in, e.g. `openai:text-embedding-3-small:1536`. */
  get embeddingSpace() {
    return this.embeddingProvider === "mock"
      ? `mock:${this.embeddingDimensions}`
      : `openai:${this.embeddingModel}:${this.embeddingDimensions}`;
  },

  /* ------------------------- Social sign-in --------------------------- */

  /** "Continue with Google / GitHub" appears once both values of a provider are set. */
  get googleClientId() {
    return raw("GOOGLE_CLIENT_ID");
  },
  get googleClientSecret() {
    return raw("GOOGLE_CLIENT_SECRET");
  },
  get githubClientId() {
    return raw("GITHUB_CLIENT_ID");
  },
  get githubClientSecret() {
    return raw("GITHUB_CLIENT_SECRET");
  },

  /* ----------------------------- Billing ------------------------------ */

  /**
   * Stripe Billing. The secret key alone is enough: with a test-mode key the
   * Pro price is created on first use and Checkout is confirmed on return.
   */
  get stripeSecretKey() {
    return raw("STRIPE_SECRET_KEY");
  },
  /** Optional: enables the webhook endpoint (needed in production for renewals and failed payments). */
  get stripeWebhookSecret() {
    return raw("STRIPE_WEBHOOK_SECRET");
  },
  /** Optional with test keys, required with live keys: the recurring price customers subscribe to. */
  get stripePriceProId() {
    return raw("STRIPE_PRICE_PRO");
  },
  /** BILLING_DEMO=true switches plans instantly without payment while no Stripe key is set. */
  get billingDemo() {
    return raw("BILLING_DEMO").toLowerCase() === "true";
  },

  /* ------------------------------ Email ------------------------------- */

  get smtpHost() {
    return raw("SMTP_HOST");
  },
  get smtpPort() {
    return Number(raw("SMTP_PORT") || "587");
  },
  get smtpUser() {
    return raw("SMTP_USER");
  },
  get smtpPass() {
    // Gmail shows app passwords in groups of four separated by spaces.
    return raw("SMTP_PASS").replace(/\s+/g, "");
  },
  get emailFrom() {
    return raw("EMAIL_FROM") || (this.smtpUser ? `Wisp <${this.smtpUser}>` : "Wisp <no-reply@localhost>");
  },
};

/** Social sign-in providers that are fully configured, in the order the buttons are shown. */
export function socialProviders(): SocialProvider[] {
  const list: SocialProvider[] = [];
  if (env.googleClientId && env.googleClientSecret) list.push("google");
  if (env.githubClientId && env.githubClientSecret) list.push("github");
  return list;
}

/** `stripe` (real Checkout), `demo` (instant switching, opt-in) or `off` (plans are read-only). */
export function billingModeFromEnv(): "stripe" | "demo" | "off" {
  if (env.stripeSecretKey) return "stripe";
  return env.billingDemo ? "demo" : "off";
}

/** Human-readable problems with the current configuration (shown in Settings → Server and at startup). */
export function configWarnings(): string[] {
  const warnings: string[] = [];
  const requested = raw("AI_PROVIDER").toLowerCase();
  if (requested && !["anthropic", "openai", "mock", "auto"].includes(requested)) {
    warnings.push(`AI_PROVIDER="${requested}" is not recognised (use anthropic, openai, mock or auto).`);
  }
  if (env.aiProvider === "anthropic" && !env.anthropicApiKey) {
    warnings.push("AI_PROVIDER is anthropic but ANTHROPIC_API_KEY is empty — chat requests will fail.");
  }
  if (env.aiProvider === "openai" && !env.openaiApiKey && !env.openaiBaseUrl) {
    warnings.push("AI_PROVIDER is openai but OPENAI_API_KEY is empty — chat requests will fail.");
  }
  if (env.aiProvider === "mock" && (env.anthropicApiKey || env.openaiApiKey)) {
    warnings.push("An API key is set but AI_PROVIDER=mock forces mock answers. Remove AI_PROVIDER (or set it to auto) to use your key.");
  }
  if (env.embeddingProvider === "openai" && !env.openaiApiKey && !env.openaiBaseUrl) {
    warnings.push("EMBEDDING_PROVIDER is openai but OPENAI_API_KEY is empty — indexing will fail.");
  }
  if (env.embeddingDimensions !== 1536) {
    warnings.push("EMBEDDING_DIMENSIONS must be 1536 to match the vector(1536) column.");
  }
  if (Boolean(env.googleClientId) !== Boolean(env.googleClientSecret)) {
    warnings.push("Google sign-in needs both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET — only one of them is set, so the button is hidden.");
  }
  if (Boolean(env.githubClientId) !== Boolean(env.githubClientSecret)) {
    warnings.push("GitHub sign-in needs both GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET — only one of them is set, so the button is hidden.");
  }
  if (env.stripeSecretKey && !/^(sk|rk)_(test|live)_/.test(env.stripeSecretKey)) {
    warnings.push("STRIPE_SECRET_KEY does not look like a Stripe secret key (it should start with sk_test_ or sk_live_). Do not use the publishable pk_ key.");
  }
  if (env.stripeSecretKey && !env.stripeSecretKey.includes("_test_") && !env.stripePriceProId) {
    warnings.push("A live Stripe key is set without STRIPE_PRICE_PRO — create the Pro price in Stripe and put its id in .env, otherwise upgrades fail.");
  }
  return warnings;
}

export function configSummary() {
  return {
    aiProvider: env.aiProvider,
    chatModel: env.chatModel,
    embeddingProvider: env.embeddingProvider,
    embeddingModel: env.embeddingProvider === "mock" ? "hashing" : env.embeddingModel,
    appUrl: env.appUrl,
    email: env.smtpHost ? `smtp (${env.smtpHost})` : "console (no SMTP configured)",
    billing: billingModeFromEnv() === "stripe" ? (env.stripeSecretKey.includes("_test_") ? "stripe (test mode)" : "stripe") : billingModeFromEnv(),
    signIn: ["email", ...socialProviders()].join(" + "),
  };
}
