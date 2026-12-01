import { and, eq, isNull, or } from "drizzle-orm";
import db from "../../database";
import { wikiPageLinkTable, wikiPageTable } from "../../database/schema";
import { getReadablePage, toPageMeta } from "../access";

async function listBacklinks(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  const rows = await db
    .select({ page: wikiPageTable })
    .from(wikiPageLinkTable)
    .innerJoin(wikiPageTable, eq(wikiPageLinkTable.sourceId, wikiPageTable.id))
    .where(
      and(
        eq(wikiPageLinkTable.targetId, pageId),
        isNull(wikiPageTable.trashedAt),
        or(
          eq(wikiPageTable.visibility, "workspace"),
          eq(wikiPageTable.ownerId, userId),
        ),
      ),
    );

  return rows.map((row) => toPageMeta(row.page));
}

export default listBacklinks;
