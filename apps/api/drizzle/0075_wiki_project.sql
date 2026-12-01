ALTER TABLE "wiki_page" ADD COLUMN "project_id" text;--> statement-breakpoint
ALTER TABLE "wiki_page" ADD CONSTRAINT "wiki_page_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "wiki_page_projectId_idx" ON "wiki_page" USING btree ("project_id");
