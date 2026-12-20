-- Projects become chatbots. A project ("workspaces") and its assistant ("bots") were two rows; they are one
-- chatbot now, and the people in it are its managers. Ids, addresses, widget keys, API keys and invite links
-- all stay the same, so nothing that is already in use stops working.
ALTER TABLE "workspaces" RENAME TO "chatbots";--> statement-breakpoint
ALTER TABLE "memberships" RENAME TO "managers";--> statement-breakpoint
ALTER TABLE "managers" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "invites" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "sources" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "ingest_jobs" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "chunks" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "conversations" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "api_keys" RENAME COLUMN "workspace_id" TO "chatbot_id";--> statement-breakpoint
ALTER TABLE "chatbots" RENAME CONSTRAINT "workspaces_pkey" TO "chatbots_pkey";--> statement-breakpoint
ALTER TABLE "chatbots" RENAME CONSTRAINT "workspaces_slug_unique" TO "chatbots_slug_unique";--> statement-breakpoint
ALTER TABLE "managers" RENAME CONSTRAINT "memberships_pkey" TO "managers_pkey";--> statement-breakpoint
ALTER TABLE "managers" RENAME CONSTRAINT "memberships_workspace_id_workspaces_id_fk" TO "managers_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER TABLE "managers" RENAME CONSTRAINT "memberships_user_id_user_id_fk" TO "managers_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "invites" RENAME CONSTRAINT "invites_workspace_id_workspaces_id_fk" TO "invites_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER TABLE "sources" RENAME CONSTRAINT "sources_workspace_id_workspaces_id_fk" TO "sources_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER TABLE "ingest_jobs" RENAME CONSTRAINT "ingest_jobs_workspace_id_workspaces_id_fk" TO "ingest_jobs_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER TABLE "chunks" RENAME CONSTRAINT "chunks_workspace_id_workspaces_id_fk" TO "chunks_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER TABLE "conversations" RENAME CONSTRAINT "conversations_workspace_id_workspaces_id_fk" TO "conversations_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER TABLE "api_keys" RENAME CONSTRAINT "api_keys_workspace_id_workspaces_id_fk" TO "api_keys_chatbot_id_chatbots_id_fk";--> statement-breakpoint
ALTER INDEX "memberships_ws_user_idx" RENAME TO "managers_chatbot_user_idx";--> statement-breakpoint
ALTER INDEX "memberships_user_idx" RENAME TO "managers_user_idx";--> statement-breakpoint
ALTER INDEX "invites_workspace_idx" RENAME TO "invites_chatbot_idx";--> statement-breakpoint
ALTER INDEX "sources_workspace_idx" RENAME TO "sources_chatbot_idx";--> statement-breakpoint
ALTER INDEX "chunks_workspace_idx" RENAME TO "chunks_chatbot_idx";--> statement-breakpoint
ALTER INDEX "conversations_workspace_idx" RENAME TO "conversations_chatbot_idx";--> statement-breakpoint
ALTER INDEX "api_keys_workspace_idx" RENAME TO "api_keys_chatbot_idx";--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "face" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "public_key" text;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "greeting" text DEFAULT 'Hi! Ask me anything about our product.' NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "system_prompt" text DEFAULT 'You are a friendly, concise support assistant. Answer only from the provided context. If the context does not contain the answer, say you don''t know and offer to connect the user with a human.' NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "accent_color" text DEFAULT '#2340e6' NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "allowed_origins" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "handoff_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
-- One name instead of two: the one visitors already see in the chat. The project's name stays when the
-- assistant was still called "Assistant", or when another assistant has the same name.
UPDATE "chatbots" c SET "name" = btrim(b."name") FROM "bots" b
WHERE b."workspace_id" = c."id"
	AND lower(btrim(b."name")) NOT IN ('', 'assistant')
	AND NOT EXISTS (SELECT 1 FROM "bots" o WHERE o."id" <> b."id" AND lower(btrim(o."name")) = lower(btrim(b."name")));--> statement-breakpoint
UPDATE "chatbots" c SET
	"public_key" = b."public_key",
	"greeting" = b."greeting",
	"system_prompt" = b."system_prompt",
	"accent_color" = b."accent_color",
	"allowed_origins" = b."allowed_origins",
	"handoff_enabled" = b."handoff_enabled",
	"updated_at" = b."updated_at"
FROM "bots" b WHERE b."workspace_id" = c."id";--> statement-breakpoint
-- A project whose assistant had gone missing gets a new widget key.
UPDATE "chatbots" SET "public_key" = 'wsp_pk_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 24) WHERE "public_key" IS NULL;--> statement-breakpoint
-- Everyone gets a face of their own, which shows where there is no picture.
UPDATE "chatbots" SET "face" = ('x' || substr(md5("id"::text), 1, 5))::bit(20)::int;--> statement-breakpoint
ALTER TABLE "chatbots" ALTER COLUMN "public_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "chatbots" ADD CONSTRAINT "chatbots_public_key_unique" UNIQUE("public_key");--> statement-breakpoint
DROP TABLE "bots";
