import { eq } from "drizzle-orm";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { getReadablePage, toPageMeta } from "../access";

async function trashPage(pageId: string, userId: string) {
  const page = await getReadablePage(pageId, userId);
  const now = new Date();

  const [updated] = await db
    .update(wikiPageTable)
    .set({ trashedAt: now, trashedBy: userId })
    .where(eq(wikiPageTable.id, page.id))
    .returning();

  await publishEvent("wiki.page_trashed", {
    workspaceId: page.workspaceId,
    pageId: page.id,
    userId,
  });

  return toPageMeta(updated!);
}

export default trashPage;
