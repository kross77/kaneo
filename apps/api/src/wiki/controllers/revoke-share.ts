import { eq } from "drizzle-orm";
import db from "../../database";
import { wikiShareTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function revokeShare(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  const deleted = await db
    .delete(wikiShareTable)
    .where(eq(wikiShareTable.pageId, pageId))
    .returning();

  return deleted;
}

export default revokeShare;
