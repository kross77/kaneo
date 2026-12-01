CREATE TABLE "wiki_page" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"parent_id" text,
	"title" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT '' NOT NULL,
	"cover" text DEFAULT '' NOT NULL,
	"type" text DEFAULT 'doc' NOT NULL,
	"visibility" text DEFAULT 'workspace' NOT NULL,
	"owner_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"content" jsonb DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb NOT NULL,
	"doc_gen" integer DEFAULT 0 NOT NULL,
	"is_template" boolean DEFAULT false NOT NULL,
	"snippet" text DEFAULT '' NOT NULL,
	"search_vector" "tsvector",
	"trashed_at" timestamp,
	"trashed_by" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_collection" (
	"page_id" text PRIMARY KEY NOT NULL,
	"schema" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"views" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_page_link" (
	"source_id" text NOT NULL,
	"target_id" text NOT NULL,
	CONSTRAINT "wiki_page_link_source_target_unique" UNIQUE("source_id","target_id")
);
--> statement-breakpoint
CREATE TABLE "wiki_revision" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"author_id" text,
	"author_name" text DEFAULT '' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_comment" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"block_id" text DEFAULT '' NOT NULL,
	"author_id" text,
	"author_name" text DEFAULT '' NOT NULL,
	"body" text NOT NULL,
	"anchor" jsonb,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_note" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"author_id" text,
	"author_name" text DEFAULT '' NOT NULL,
	"agent" text DEFAULT '' NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wiki_favorite" (
	"user_id" text NOT NULL,
	"page_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "wiki_favorite_user_page_unique" UNIQUE("user_id","page_id")
);
--> statement-breakpoint
CREATE TABLE "wiki_share" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "wiki_share_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "wiki_file" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"object_key" text NOT NULL,
	"filename" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "wiki_file_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_trashed_by_user_id_fk" FOREIGN KEY ("trashed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_parent_id_wiki_page_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiki_collection" ADD CONSTRAINT "wiki_collection_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_page_link" ADD CONSTRAINT "wiki_page_link_source_id_wiki_page_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_page_link" ADD CONSTRAINT "wiki_page_link_target_id_wiki_page_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_revision" ADD CONSTRAINT "wiki_revision_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_revision" ADD CONSTRAINT "wiki_revision_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_comment" ADD CONSTRAINT "wiki_comment_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_comment" ADD CONSTRAINT "wiki_comment_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_note" ADD CONSTRAINT "wiki_note_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_note" ADD CONSTRAINT "wiki_note_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_favorite" ADD CONSTRAINT "wiki_favorite_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_favorite" ADD CONSTRAINT "wiki_favorite_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_share" ADD CONSTRAINT "wiki_share_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_share" ADD CONSTRAINT "wiki_share_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_file" ADD CONSTRAINT "wiki_file_page_id_wiki_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."wiki_page"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wiki_file" ADD CONSTRAINT "wiki_file_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "wiki_page_workspaceId_idx" ON "wiki_page" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "wiki_page_parentId_idx" ON "wiki_page" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "wiki_page_ownerId_idx" ON "wiki_page" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "wiki_page_trashedAt_idx" ON "wiki_page" USING btree ("trashed_at");--> statement-breakpoint
CREATE INDEX "wiki_page_search_vector_idx" ON "wiki_page" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "wiki_page_link_targetId_idx" ON "wiki_page_link" USING btree ("target_id");--> statement-breakpoint
CREATE INDEX "wiki_revision_pageId_createdAt_idx" ON "wiki_revision" USING btree ("page_id","created_at");--> statement-breakpoint
CREATE INDEX "wiki_comment_pageId_createdAt_idx" ON "wiki_comment" USING btree ("page_id","created_at");--> statement-breakpoint
CREATE INDEX "wiki_note_pageId_createdAt_idx" ON "wiki_note" USING btree ("page_id","created_at");--> statement-breakpoint
CREATE INDEX "wiki_favorite_pageId_idx" ON "wiki_favorite" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "wiki_share_pageId_idx" ON "wiki_share" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "wiki_file_pageId_idx" ON "wiki_file" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "wiki_file_workspaceId_idx" ON "wiki_file" USING btree ("workspace_id");
