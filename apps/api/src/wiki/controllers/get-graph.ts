import { and, eq, inArray, isNull, or } from "drizzle-orm";
import db from "../../database";
import { wikiPageLinkTable, wikiPageTable } from "../../database/schema";
import { toPageMeta } from "../access";
import { wikiScopeCondition } from "../scope";

async function getGraph(
  workspaceId: string,
  userId: string,
  projectId: string | null = null,
) {
  const scope = await wikiScopeCondition(workspaceId, userId, projectId);
  const pages = await db
    .select()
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
      ),
    );

  const pageIds = pages.map((p) => p.id);
  if (pageIds.length === 0) {
    return { nodes: [], edges: [] };
  }

  const links = await db
    .select({
      sourceId: wikiPageLinkTable.sourceId,
      targetId: wikiPageLinkTable.targetId,
    })
    .from(wikiPageLinkTable)
    .where(
      and(
        inArray(wikiPageLinkTable.sourceId, pageIds),
        inArray(wikiPageLinkTable.targetId, pageIds),
      ),
    );

  return {
    nodes: pages.map(toPageMeta),
    edges: links,
  };
}

export default getGraph;
