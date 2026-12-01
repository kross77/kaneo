import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiRevisionTable } from "../../database/schema";
import { getReadablePage } from "../access";
import updatePageContent from "./update-page-content";

async function restoreRevision(
  pageId: string,
  revisionId: string,
  userId: string,
  authorName: string,
) {
  const revision = await db.query.wikiRevisionTable.findFirst({
    where: eq(wikiRevisionTable.id, revisionId),
  });
  if (!revision || revision.pageId !== pageId) {
    throw new HTTPException(404, { message: "Revision not found" });
  }

  const page = await getReadablePage(pageId, userId);

  return updatePageContent(
    pageId,
    revision.content,
    page.docGen,
    userId,
    authorName,
  );
}

export default restoreRevision;
