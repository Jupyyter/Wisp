CREATE TABLE "invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"token" text NOT NULL,
	"role" text DEFAULT 'agent' NOT NULL,
	"created_by" text,
	"max_uses" integer,
	"uses" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "invites_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "handoff_at" timestamp;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "invites_workspace_idx" ON "invites" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "memberships_user_idx" ON "memberships" USING btree ("user_id");--> statement-breakpoint
-- Backfill: conversations that already went to a person (waiting now, or answered by an agent).
UPDATE "conversations" c SET "handoff_at" = COALESCE(
	(SELECT min(m."created_at") FROM "messages" m WHERE m."conversation_id" = c."id" AND m."role" = 'agent'),
	c."last_message_at"
)
WHERE c."handoff_at" IS NULL
	AND (c."status" = 'handoff' OR EXISTS (SELECT 1 FROM "messages" m WHERE m."conversation_id" = c."id" AND m."role" = 'agent'));
