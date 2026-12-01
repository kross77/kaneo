import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { getReadablePage, toPageFull } from "../access";
import { updateSearchVector } from "../content";

type UpdatePageMetaInput = {
  title?: string;
  icon?: string;
  cover?: string;
  visibility?: "workspace" | "private";
  tags?: string[];
  description?: string;
  props?: Record<string, unknown>;
};

async function updatePageMeta(
  pageId: string,
  input: UpdatePageMetaInput,
  userId: string,
) {
  const page = await getReadablePage(pageId, userId);

  const patch: Partial<typeof wikiPageTable.$inferInsert> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.icon !== undefined) patch.icon = input.icon;
  if (input.cover !== undefined) patch.cover = input.cover;
  if (input.visibility !== undefined) patch.visibility = input.visibility;
  if (input.tags !== undefined) patch.tags = input.tags;
  if (input.description !== undefined) patch.description = input.description;
  if (input.props !== undefined) patch.props = input.props;

  if (Object.keys(patch).length === 0) {
    throw new HTTPException(400, { message: "No fields to update" });
  }

  const [updated] = await db
    .update(wikiPageTable)
    .set(patch)
    .where(eq(wikiPageTable.id, page.id))
    .returning();

  if (!updated) {
    throw new HTTPException(404, { message: "Page not found" });
  }

  await updateSearchVector(updated.id);

  await publishEvent("wiki.page_updated", {
    workspaceId: updated.workspaceId,
    pageId: updated.id,
    userId,
  });

  return toPageFull(updated);
}

export default updatePageMeta;
