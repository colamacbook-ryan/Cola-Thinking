ALTER TABLE "edges" ADD COLUMN "kind" text DEFAULT 'flow' NOT NULL;--> statement-breakpoint
ALTER TABLE "edges" ADD COLUMN "animated" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "status" text DEFAULT 'idea' NOT NULL;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "width" double precision;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "height" double precision;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "parent_id" uuid;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "nodes" ADD COLUMN "tech" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "nodes" ADD CONSTRAINT "nodes_parent_id_nodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."nodes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "nodes_parent_id_idx" ON "nodes" USING btree ("parent_id");