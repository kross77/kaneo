import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { getReadablePage, toPageMeta } from "../access";

async function restorePage(pageId: string, userId: string) {
  const page = await getReadablePage(pageId, userId, { includeTrash: true });

  if (!page.trashedAt) {
    throw new HTTPException(400, { message: "Page is not in trash" });
  }

  const [updated] = await db
    .update(wikiPageTable)
    .set({ trashedAt: null, trashedBy: null })
    .where(eq(wikiPageTable.id, page.id))
    .returning();

  await publishEvent("wiki.page_restored", {
    workspaceId: page.workspaceId,
    pageId: page.id,
    userId,
  });

  return toPageMeta(updated!);
}

export default restorePage;
