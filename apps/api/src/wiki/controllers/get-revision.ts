import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiRevisionTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function getRevision(revisionId: string, userId: string) {
  const revision = await db.query.wikiRevisionTable.findFirst({
    where: eq(wikiRevisionTable.id, revisionId),
  });
  if (!revision) {
    throw new HTTPException(404, { message: "Revision not found" });
  }

  await getReadablePage(revision.pageId, userId);
  return revision;
}

export default getRevision;
