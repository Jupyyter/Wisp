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
/* Projects (multi-tenancy)                                            */
/*                                                                     */
/* A project is called a "workspace" in the database: every table      */
/* keeps its workspace_id column. In the interface it is a project.    */
/* An account can own and join any number of them.                    */
/* ------------------------------------------------------------------ */

export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  /** The project's picture (/api/avatars/…), or null for its initial on the accent colour. */
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Billing (per account)                                               */
/*                                                                     */
/* A plan belongs to a person, not to a project. Everything a project  */
/* uses (messages, sources, team members) counts against the plan of   */
/* the project's owner. No row = the Free plan.                        */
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

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("owner"), // owner | admin | agent (see lib/permissions.ts)
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("memberships_ws_user_idx").on(t.workspaceId, t.userId), index("memberships_user_idx").on(t.userId)],
);

/**
 * Invite links. Anyone holding the link can join the project with the given
 * role until it expires, runs out of uses or is revoked. The token is kept in
 * plain text so the people who manage the project can copy the link again.
 */
export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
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
  (t) => [index("invites_workspace_idx").on(t.workspaceId)],
);

/* ------------------------------------------------------------------ */
/* Bot configuration (one assistant per project)                       */
/* ------------------------------------------------------------------ */

export const bots = pgTable("bots", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  /** Public identifier embedded in the widget snippet (safe to expose). */
  publicKey: text("public_key").notNull().unique(),
  name: text("name").notNull().default("Assistant"),
  greeting: text("greeting")
    .notNull()
    .default("Hi! Ask me anything about our product."),
  systemPrompt: text("system_prompt")
    .notNull()
    .default(
      "You are a friendly, concise support assistant. Answer only from the provided context. If the context does not contain the answer, say you don't know and offer to connect the user with a human.",
    ),
  accentColor: text("accent_color").notNull().default("#6d5dfc"),
  /** Comma-separated list of origins allowed to embed the widget; empty = any. */
  allowedOrigins: text("allowed_origins").notNull().default(""),
  handoffEnabled: boolean("handoff_enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Knowledge base                                                      */
/* ------------------------------------------------------------------ */

export const sources = pgTable(
  "sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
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
  (t) => [index("sources_workspace_idx").on(t.workspaceId)],
);

export const ingestJobs = pgTable(
  "ingest_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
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
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    idx: integer("idx").notNull(),
    content: text("content").notNull(),
    tokenCount: integer("token_count").notNull().default(0),
    meta: jsonb("meta").$type<{ page?: number; heading?: string }>().default({}),
    embedding: vector("embedding", { dimensions: 1536 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("chunks_workspace_idx").on(t.workspaceId),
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
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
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
    index("conversations_workspace_idx").on(t.workspaceId, t.lastMessageAt),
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
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** First characters of the key, shown in the UI. */
    prefix: text("prefix").notNull(),
    /** sha256 of the full key. The key itself is never stored. */
    keyHash: text("key_hash").notNull().unique(),
    lastUsedAt: timestamp("last_used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("api_keys_workspace_idx").on(t.workspaceId)],
);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const workspacesRelations = relations(workspaces, ({ many, one }) => ({
  memberships: many(memberships),
  invites: many(invites),
  sources: many(sources),
  bot: one(bots, { fields: [workspaces.id], references: [bots.workspaceId] }),
}));

export const invitesRelations = relations(invites, ({ one }) => ({
  workspace: one(workspaces, { fields: [invites.workspaceId], references: [workspaces.id] }),
  creator: one(user, { fields: [invites.createdBy], references: [user.id] }),
}));

export const membershipsRelations = relations(memberships, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [memberships.workspaceId],
    references: [workspaces.id],
  }),
  user: one(user, { fields: [memberships.userId], references: [user.id] }),
}));

export const sourcesRelations = relations(sources, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [sources.workspaceId],
    references: [workspaces.id],
  }),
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

export type Workspace = typeof workspaces.$inferSelect;
export type BillingAccount = typeof billingAccounts.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Invite = typeof invites.$inferSelect;
export type Bot = typeof bots.$inferSelect;
export type Source = typeof sources.$inferSelect;
export type Chunk = typeof chunks.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type ApiKey = typeof apiKeys.$inferSelect;
