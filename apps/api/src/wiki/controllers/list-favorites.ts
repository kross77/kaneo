import { and, asc, eq, isNull, or } from "drizzle-orm";
import db from "../../database";
import { wikiFavoriteTable, wikiPageTable } from "../../database/schema";
import { toPageMeta } from "../access";
import { wikiScopeCondition } from "../scope";

async function listFavorites(
  workspaceId: string,
  userId: string,
  projectId: string | null = null,
) {
  const scope = await wikiScopeCondition(workspaceId, userId, projectId);
  const rows = await db
    .select({
      page: wikiPageTable,
      position: wikiFavoriteTable.position,
    })
    .from(wikiFavoriteTable)
    .innerJoin(wikiPageTable, eq(wikiFavoriteTable.pageId, wikiPageTable.id))
    .where(
      and(
        eq(wikiFavoriteTable.userId, userId),
        eq(wikiPageTable.workspaceId, workspaceId),
        scope,
        isNull(wikiPageTable.trashedAt),
        or(
          eq(wikiPageTable.visibility, "workspace"),
          eq(wikiPageTable.ownerId, userId),
        ),
      ),
    )
    .orderBy(asc(wikiFavoriteTable.position), asc(wikiPageTable.title));

  return rows.map((row) => ({
    ...toPageMeta(row.page),
    favoritePosition: row.position,
  }));
}

export default listFavorites;
