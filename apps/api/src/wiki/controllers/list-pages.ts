import { and, asc, eq, isNotNull, isNull, or } from "drizzle-orm";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { toPageMeta } from "../access";
import { wikiScopeCondition } from "../scope";

async function listPages(
  workspaceId: string,
  userId: string,
  options?: { trash?: boolean; projectId?: string | null },
) {
  const scope = await wikiScopeCondition(
    workspaceId,
    userId,
    options?.projectId ?? null,
  );
  const rows = await db
    .select()
    .from(wikiPageTable)
    .where(
      and(
        eq(wikiPageTable.workspaceId, workspaceId),
        scope,
        options?.trash
          ? isNotNull(wikiPageTable.trashedAt)
          : isNull(wikiPageTable.trashedAt),
        or(
          eq(wikiPageTable.visibility, "workspace"),
          eq(wikiPageTable.ownerId, userId),
        ),
      ),
    )
    .orderBy(asc(wikiPageTable.position), asc(wikiPageTable.createdAt));

  return rows.map(toPageMeta);
}

export default listPages;
