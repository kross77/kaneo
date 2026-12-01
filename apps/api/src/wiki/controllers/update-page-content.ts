import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiPageTable, wikiRevisionTable } from "../../database/schema";
import { publishEvent } from "../../events";
import {
  extractPageLinkIds,
  extractPlainText,
  syncPageLinks,
  updateSearchVector,
} from "../content";
import { getReadablePage, toPageFull } from "../access";

async function updatePageContent(
  pageId: string,
  content: Record<string, unknown>,
  expectedDocGen: number,
  userId: string,
  authorName: string,
) {
  const page = await getReadablePage(pageId, userId);

  if (page.docGen !== expectedDocGen) {
    throw new HTTPException(409, {
      message: "Document generation mismatch",
    });
  }

  const snippet = extractPlainText(content);
  const nextDocGen = page.docGen + 1;

  const [updated] = await db
    .update(wikiPageTable)
    .set({
      content,
      docGen: nextDocGen,
      snippet,
    })
    .where(eq(wikiPageTable.id, page.id))
    .returning();

  if (!updated) {
    throw new HTTPException(404, { message: "Page not found" });
  }

  await db.insert(wikiRevisionTable).values({
    pageId: updated.id,
    authorId: userId,
    authorName,
    title: updated.title,
    content,
  });

  const linkIds = extractPageLinkIds(content);
  await syncPageLinks(updated.id, linkIds);
  await updateSearchVector(updated.id);

  await publishEvent("wiki.page_content_updated", {
    workspaceId: updated.workspaceId,
    pageId: updated.id,
    userId,
    docGen: nextDocGen,
  });

  return toPageFull(updated);
}

export default updatePageContent;
