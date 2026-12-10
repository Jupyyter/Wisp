CREATE TABLE "billing_accounts" (
	"user_id" text PRIMARY KEY NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"stripe_customer_id" text,
	"stripe_subscription_id" text,
	"subscription_status" text,
	"current_period_end" timestamp,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "billing_accounts_stripe_customer_id_unique" UNIQUE("stripe_customer_id")
);
--> statement-breakpoint
ALTER TABLE "workspaces" DROP CONSTRAINT "workspaces_stripe_customer_id_unique";--> statement-breakpoint
ALTER TABLE "billing_accounts" ADD CONSTRAINT "billing_accounts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Plans used to belong to projects. Each owner keeps the best plan any of their projects had
-- (a paid Pro first), with its Stripe customer and subscription.
INSERT INTO "billing_accounts" ("user_id", "plan", "stripe_customer_id", "stripe_subscription_id", "subscription_status", "current_period_end", "cancel_at_period_end")
SELECT DISTINCT ON (m."user_id") m."user_id", w."plan", w."stripe_customer_id", w."stripe_subscription_id", w."subscription_status", w."current_period_end", w."cancel_at_period_end"
FROM "workspaces" w
JOIN "memberships" m ON m."workspace_id" = w."id" AND m."role" = 'owner'
WHERE w."plan" = 'pro' OR w."stripe_customer_id" IS NOT NULL
ORDER BY m."user_id", (w."plan" = 'pro') DESC, w."current_period_end" DESC NULLS LAST
ON CONFLICT DO NOTHING;--> statement-breakpoint
ALTER TABLE "workspaces" DROP COLUMN "plan";--> statement-breakpoint
ALTER TABLE "workspaces" DROP COLUMN "stripe_customer_id";--> statement-breakpoint
ALTER TABLE "workspaces" DROP COLUMN "stripe_subscription_id";--> statement-breakpoint
ALTER TABLE "workspaces" DROP COLUMN "subscription_status";--> statement-breakpoint
ALTER TABLE "workspaces" DROP COLUMN "current_period_end";--> statement-breakpoint
ALTER TABLE "workspaces" DROP COLUMN "cancel_at_period_end";