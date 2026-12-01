import { and, eq, isNull, or, sql } from "drizzle-orm";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { wikiScopeCondition } from "../scope";

async function searchPages(
  workspaceId: string,
  query: string,
  userId: string,
  projectId: string | null = null,
) {
  const scope = await wikiScopeCondition(workspaceId, userId, projectId);
  const rows = await db
    .select({
      id: wikiPageTable.id,
      title: wikiPageTable.title,
      snippet: wikiPageTable.snippet,
      type: wikiPageTable.type,
      parentId: wikiPageTable.parentId,
      rank: sql<number>`ts_rank(${wikiPageTable.searchVector}, plainto_tsquery('english', ${query}))`,
    })
    .from(wikiPageTable)
    .where(
      and(
        eq(wikiPageTable.workspaceId, workspaceId),
        scope,
        isNull(wikiPageTable.trashedAt),
        or(
          eq(wikiPageTable.visibility, "workspace"),
          eq(wikiPageTable.ownerId, userId),
        ),
        sql`${wikiPageTable.searchVector} @@ plainto_tsquery('english', ${query})`,
      ),
    )
    .orderBy(
      sql`ts_rank(${wikiPageTable.searchVector}, plainto_tsquery('english', ${query})) desc`,
    )
    .limit(50);

  return rows.map((row) => ({
    ...row,
    parentId: row.parentId ?? null,
    type: row.type as "doc" | "collection",
  }));
}

export default searchPages;
