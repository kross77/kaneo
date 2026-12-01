import { and, eq, isNull, max, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiCollectionTable, wikiPageTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { emptyDoc } from "../content";
import { toPageFull } from "../access";
import { assertProjectInWorkspace, wikiProjectCondition } from "../scope";

type CreatePageInput = {
  workspaceId: string;
  projectId?: string | null;
  parentId?: string;
  title?: string;
  type?: "doc" | "collection";
  visibility?: "workspace" | "private";
};

async function createPage(input: CreatePageInput, userId: string) {
  const type = input.type ?? "doc";
  const visibility = input.visibility ?? "workspace";
  const title = input.title ?? "Untitled";

  let projectId: string | null = input.projectId ?? null;

  if (input.parentId) {
    const parent = await db.query.wikiPageTable.findFirst({
      where: and(
        eq(wikiPageTable.id, input.parentId),
        eq(wikiPageTable.workspaceId, input.workspaceId),
        isNull(wikiPageTable.trashedAt),
      ),
    });
    if (!parent) {
      throw new HTTPException(404, { message: "Parent page not found" });
    }
    if (projectId && (parent.projectId ?? null) !== projectId) {
      throw new HTTPException(400, {
        message: "Parent page is in a different wiki",
      });
    }
    projectId = parent.projectId ?? null;
  } else if (projectId) {
    await assertProjectInWorkspace(input.workspaceId, projectId, userId);
  }

  const [positionRow] = await db
    .select({ maxPosition: max(wikiPageTable.position) })
    .from(wikiPageTable)
    .where(
      and(
        eq(wikiPageTable.workspaceId, input.workspaceId),
        wikiProjectCondition(projectId),
        input.parentId
          ? eq(wikiPageTable.parentId, input.parentId)
          : isNull(wikiPageTable.parentId),
        isNull(wikiPageTable.trashedAt),
      ),
    );

  const position = (positionRow?.maxPosition ?? -1) + 1;

  const [page] = await db
    .insert(wikiPageTable)
    .values({
      workspaceId: input.workspaceId,
      projectId,
      parentId: input.parentId ?? null,
      title,
      type,
      visibility,
      ownerId: userId,
      position,
      content: emptyDoc(),
    })
    .returning();

  if (!page) {
    throw new Error("Failed to create wiki page");
  }

  let collection = null;
  if (type === "collection") {
    [collection] = await db
      .insert(wikiCollectionTable)
      .values({ pageId: page.id })
      .returning();
  }

  await db
    .update(wikiPageTable)
    .set({
      searchVector: sql`to_tsvector('english', ${title})`,
    })
    .where(eq(wikiPageTable.id, page.id));

  await publishEvent("wiki.page_created", {
    workspaceId: input.workspaceId,
    pageId: page.id,
    userId,
  });

  return toPageFull(page, collection);
}

export default createPage;
