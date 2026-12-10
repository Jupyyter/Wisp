ALTER TABLE "sources" ADD COLUMN "embedding_space" text;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "cancel_at_period_end" boolean DEFAULT false NOT NULL;