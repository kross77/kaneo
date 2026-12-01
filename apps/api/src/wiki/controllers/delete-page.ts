import { eq } from "drizzle-orm";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { getReadablePage, toPageMeta } from "../access";

async function deletePage(pageId: string, userId: string) {
  const page = await getReadablePage(pageId, userId, { includeTrash: true });

  const [deleted] = await db
    .delete(wikiPageTable)
    .where(eq(wikiPageTable.id, page.id))
    .returning();

  await publishEvent("wiki.page_deleted", {
    workspaceId: page.workspaceId,
    pageId: page.id,
    userId,
  });

  return toPageMeta(deleted!);
}

export default deletePage;
