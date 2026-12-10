ALTER TABLE "workspaces" ADD COLUMN "image" text;--> statement-breakpoint
-- /app/plans is a page now: a project that already used "plans" as its address moves to "plans-<id>".
UPDATE "workspaces" SET "slug" = 'plans-' || substr(replace("id"::text, '-', ''), 1, 6) WHERE "slug" = 'plans';
