import { asc, eq } from "drizzle-orm";
import db from "../../database";
import { wikiCommentTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function listComments(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  return db
    .select()
    .from(wikiCommentTable)
    .where(eq(wikiCommentTable.pageId, pageId))
    .orderBy(asc(wikiCommentTable.createdAt));
}

export default listComments;
