import { desc, eq } from "drizzle-orm";
import db from "../../database";
import { wikiRevisionTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function listRevisions(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  return db
    .select()
    .from(wikiRevisionTable)
    .where(eq(wikiRevisionTable.pageId, pageId))
    .orderBy(desc(wikiRevisionTable.createdAt));
}

export default listRevisions;
