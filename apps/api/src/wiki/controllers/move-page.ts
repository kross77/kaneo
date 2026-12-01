import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { getReadablePage, toPageMeta } from "../access";
import { wikiProjectCondition } from "../scope";

type WikiTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertNotDescendant(
  pageId: string,
  parentId: string,
  workspaceId: string,
) {
  let currentId: string | null = parentId;
  let guard = 0;

  while (currentId && guard++ < 100) {
    if (currentId === pageId) {
      throw new HTTPException(400, {
        message: "A page cannot be moved under one of its descendants",
      });
    }

    const ancestor: { parentId: string | null } | undefined =
      await db.query.wikiPageTable.findFirst({
        where: and(
          eq(wikiPageTable.id, currentId),
          eq(wikiPageTable.workspaceId, workspaceId),
        ),
        columns: { parentId: true },
      });

    currentId = ancestor?.parentId ?? null;
  }
}

async function listActiveSiblings(
  tx: WikiTransaction | typeof db,
  workspaceId: string,
  parentId: string | null,
  projectId: string | null,
  excludeId: string,
) {
  return tx.query.wikiPageTable.findMany({
    where: and(
      eq(wikiPageTable.workspaceId, workspaceId),
      wikiProjectCondition(projectId),
      parentId
        ? eq(wikiPageTable.parentId, parentId)
        : isNull(wikiPageTable.parentId),
      isNull(wikiPageTable.trashedAt),
      ne(wikiPageTable.id, excludeId),
    ),
    orderBy: [asc(wikiPageTable.position), asc(wikiPageTable.createdAt)],
    columns: { id: true },
  });
}

async function reindexSiblings(
  tx: WikiTransaction,
  workspaceId: string,
  parentId: string | null,
  orderedIds: string[],
) {
  for (let position = 0; position < orderedIds.length; position++) {
    const id = orderedIds[position];
    if (!id) continue;
    await tx
      .update(wikiPageTable)
      .set({
        parentId,
        position,
      })
      .where(
        and(
          eq(wikiPageTable.id, id),
          eq(wikiPageTable.workspaceId, workspaceId),
        ),
      );
  }
}

async function movePage(
  pageId: string,
  parentId: string | null,
  position: number,
  userId: string,
) {
  const page = await getReadablePage(pageId, userId);
  const previousParentId = page.parentId ?? null;

  if (parentId) {
    const parent = await db.query.wikiPageTable.findFirst({
      where: and(
        eq(wikiPageTable.id, parentId),
        eq(wikiPageTable.workspaceId, page.workspaceId),
        isNull(wikiPageTable.trashedAt),
      ),
    });
    if (!parent) {
      throw new HTTPException(404, { message: "Parent page not found" });
    }
    if ((parent.projectId ?? null) !== (page.projectId ?? null)) {
      throw new HTTPException(400, {
        message: "A page stays in its own wiki",
      });
    }
    if (parentId === page.id) {
      throw new HTTPException(400, {
        message: "A page cannot be its own parent",
      });
    }
    await assertNotDescendant(page.id, parentId, page.workspaceId);
  }

  await db.transaction(async (tx) => {
    const siblings = await listActiveSiblings(
      tx,
      page.workspaceId,
      parentId,
      page.projectId ?? null,
      page.id,
    );
    const insertAt = Math.max(
      0,
      Math.min(Math.trunc(position), siblings.length),
    );
    const orderedIds = [
      ...siblings.slice(0, insertAt).map((sibling) => sibling.id),
      page.id,
      ...siblings.slice(insertAt).map((sibling) => sibling.id),
    ];

    await reindexSiblings(tx, page.workspaceId, parentId, orderedIds);

    if (previousParentId !== parentId) {
      const previousSiblings = await listActiveSiblings(
        tx,
        page.workspaceId,
        previousParentId,
        page.projectId ?? null,
        page.id,
      );
      await reindexSiblings(
        tx,
        page.workspaceId,
        previousParentId,
        previousSiblings.map((sibling) => sibling.id),
      );
    }
  });

  const updated = await db.query.wikiPageTable.findFirst({
    where: eq(wikiPageTable.id, page.id),
  });

  if (!updated) {
    throw new HTTPException(404, { message: "Page not found" });
  }

  await publishEvent("wiki.page_moved", {
    workspaceId: updated.workspaceId,
    pageId: updated.id,
    userId,
    parentId,
    position: updated.position,
  });

  return toPageMeta(updated);
}

export default movePage;
