import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiCollectionTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { getReadablePage, toPageFull } from "../access";

async function updateCollection(
  pageId: string,
  input: { schema?: unknown[]; views?: unknown[] },
  userId: string,
) {
  const page = await getReadablePage(pageId, userId);

  if (page.type !== "collection") {
    throw new HTTPException(400, { message: "Page is not a collection" });
  }

  const patch: Partial<typeof wikiCollectionTable.$inferInsert> = {};
  if (input.schema !== undefined) patch.schema = input.schema;
  if (input.views !== undefined) patch.views = input.views;

  if (Object.keys(patch).length === 0) {
    throw new HTTPException(400, { message: "No fields to update" });
  }

  const [collection] = await db
    .update(wikiCollectionTable)
    .set(patch)
    .where(eq(wikiCollectionTable.pageId, page.id))
    .returning();

  await publishEvent("wiki.collection_updated", {
    workspaceId: page.workspaceId,
    pageId: page.id,
    userId,
  });

  return toPageFull(page, collection ?? null);
}

export default updateCollection;
