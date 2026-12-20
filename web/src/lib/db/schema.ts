import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/* ------------------------------------------------------------------ */
/* Better Auth tables (shape required by better-auth's drizzle adapter) */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ------------------------------------------------------------------ */
/* Chatbots (multi-tenancy)                                            */
/*                                                                     */
/* Everything hangs off a chatbot: its sources, conversations, API     */
/* keys, managers and invite links all carry its id. An account can    */
/* own chatbots and help manage other people's.                        */
/* ------------------------------------------------------------------ */

export const chatbots = pgTable("chatbots", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** What it is called, in the dashboard and in the chat its visitors see. */
  name: text("name").notNull(),
  /** Its address in the dashboard: /app/<slug>. It stays the same when the chatbot is renamed. */
  slug: text("slug").notNull().unique(),
  /** Its picture (/api/avatars/…), or null for its drawn face. */
  image: text("image"),
  /** Which face it is drawn with while it has no picture (see lib/faces.ts). */
  face: integer("face").notNull().default(0),
  /** Public identifier embedded in the widget snippet (safe to expose). */
  publicKey: text("public_key").notNull().unique(),
  greeting: text("greeting")
    .notNull()
    .default("Hi! Ask me anything about our product."),
  systemPrompt: text("system_prompt")
    .notNull()
    .default(
      "You are a friendly, concise support assistant. Answer only from the provided context. If the context does not contain the answer, say you don't know and offer to connect the user with a human.",
    ),
  accentColor: text("accent_color").notNull().default("#2340e6"),
  /** Comma-separated list of origins allowed to embed the widget; empty = any. */
  allowedOrigins: text("allowed_origins").notNull().default(""),
  handoffEnabled: boolean("handoff_enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Billing (per account)                                               */
/*                                                                     */
/* A plan belongs to a person, not to a chatbot. Everything a chatbot  */
/* uses (messages, sources, managers) counts against the plan of its   */
/* owner. No row = the Free plan.                                      */
/* ------------------------------------------------------------------ */

export const billingAccounts = pgTable("billing_accounts", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"), // free | pro
  /** Stripe Billing state, synced by the webhook. */
  stripeCustomerId: text("stripe_customer_id").unique(),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: text("subscription_status"), // active | trialing | past_due | canceled | demo | ...
  currentPeriodEnd: timestamp("current_period_end"),
  /** True when the subscription is set to end at currentPeriodEnd (downgrade scheduled). */
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Who can open a chatbot, and what they may do there. Exactly one of them is its owner. */
export const managers = pgTable(
  "managers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("owner"), // owner | admin | agent (see lib/permissions.ts)
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("managers_chatbot_user_idx").on(t.chatbotId, t.userId), index("managers_user_idx").on(t.userId)],
);

/**
 * Invite links. Anyone holding the link becomes a manager of the chatbot with
 * the given role until it expires, runs out of uses or is revoked. The token
 * is kept in plain text so the link can be copied again.
 */
export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    role: text("role").notNull().default("agent"), // admin | agent
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    /** null = any number of people can use the link. */
    maxUses: integer("max_uses"),
    uses: integer("uses").notNull().default(0),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("invites_chatbot_idx").on(t.chatbotId)],
);

/* ------------------------------------------------------------------ */
/* Knowledge base                                                      */
/* ------------------------------------------------------------------ */

export const sources = pgTable(
  "sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // pdf | url | text
    name: text("name").notNull(),
    url: text("url"),
    /** Path of the uploaded file relative to UPLOAD_DIR (pdf only). */
    filePath: text("file_path"),
    /** Raw text for `text` sources. */
    content: text("content"),
    status: text("status").notNull().default("queued"), // queued | processing | ready | failed
    error: text("error"),
    chunkCount: integer("chunk_count").notNull().default(0),
    charCount: integer("char_count").notNull().default(0),
    /**
     * Vector space the chunks were embedded in (e.g. `mock:1536`,
     * `openai:text-embedding-3-small:1536`). Sources indexed with a different
     * embedding configuration are skipped by retrieval until re-indexed.
     */
    embeddingSpace: text("embedding_space"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("sources_chatbot_idx").on(t.chatbotId)],
);

export const ingestJobs = pgTable(
  "ingest_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("queued"), // queued | leased | done | failed
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    leasedBy: text("leased_by"),
    leaseExpiresAt: timestamp("lease_expires_at"),
    lastError: text("last_error"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("ingest_jobs_status_idx").on(t.status, t.createdAt)],
);

export const chunks = pgTable(
  "chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    idx: integer("idx").notNull(),
    content: text("content").notNull(),
    tokenCount: integer("token_count").notNull().default(0),
    meta: jsonb("meta").$type<{ page?: number; heading?: string }>().default({}),
    embedding: vector("embedding", { dimensions: 1536 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("chunks_chatbot_idx").on(t.chatbotId),
    index("chunks_source_idx").on(t.sourceId),
    index("chunks_embedding_hnsw_idx").using(
      "hnsw",
      t.embedding.op("vector_cosine_ops"),
    ),
  ],
);

/* ------------------------------------------------------------------ */
/* Conversations                                                       */
/* ------------------------------------------------------------------ */

export type Citation = {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  score: number;
  excerpt: string;
  page?: number;
};

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    channel: text("channel").notNull().default("widget"), // widget | playground | api
    /** Anonymous visitor id generated by the widget. */
    visitorId: text("visitor_id"),
    status: text("status").notNull().default("open"), // open | handoff | closed
    title: text("title"),
    /** When the conversation first went to a person (the assistant asked for one, or someone took over). */
    handoffAt: timestamp("handoff_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    lastMessageAt: timestamp("last_message_at").notNull().defaultNow(),
  },
  (t) => [
    index("conversations_chatbot_idx").on(t.chatbotId, t.lastMessageAt),
    index("conversations_visitor_idx").on(t.visitorId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant | agent | system
    content: text("content").notNull(),
    citations: jsonb("citations").$type<Citation[]>().default([]),
    usage: jsonb("usage")
      .$type<{ inputTokens?: number; outputTokens?: number; model?: string }>()
      .default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* API keys (server-to-server access to the public API)                */
/* ------------------------------------------------------------------ */

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatbotId: uuid("chatbot_id")
      .notNull()
      .references(() => chatbots.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** First characters of the key, shown in the UI. */
    prefix: text("prefix").notNull(),
    /** sha256 of the full key. The key itself is never stored. */
    keyHash: text("key_hash").notNull().unique(),
    lastUsedAt: timestamp("last_used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("api_keys_chatbot_idx").on(t.chatbotId)],
);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const chatbotsRelations = relations(chatbots, ({ many }) => ({
  managers: many(managers),
  invites: many(invites),
  sources: many(sources),
}));

export const invitesRelations = relations(invites, ({ one }) => ({
  chatbot: one(chatbots, { fields: [invites.chatbotId], references: [chatbots.id] }),
  creator: one(user, { fields: [invites.createdBy], references: [user.id] }),
}));

export const managersRelations = relations(managers, ({ one }) => ({
  chatbot: one(chatbots, { fields: [managers.chatbotId], references: [chatbots.id] }),
  user: one(user, { fields: [managers.userId], references: [user.id] }),
}));

export const sourcesRelations = relations(sources, ({ one, many }) => ({
  chatbot: one(chatbots, { fields: [sources.chatbotId], references: [chatbots.id] }),
  chunks: many(chunks),
}));

export const chunksRelations = relations(chunks, ({ one }) => ({
  source: one(sources, { fields: [chunks.sourceId], references: [sources.id] }),
}));

export const conversationsRelations = relations(conversations, ({ many }) => ({
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export type Chatbot = typeof chatbots.$inferSelect;
export type BillingAccount = typeof billingAccounts.$inferSelect;
export type Manager = typeof managers.$inferSelect;
export type Invite = typeof invites.$inferSelect;
export type Source = typeof sources.$inferSelect;
export type Chunk = typeof chunks.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type ApiKey = typeof apiKeys.$inferSelect;
