import type { Context, Next } from "hono";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { User } from "better-auth/types";
import db from "../database";
import {
  wikiCommentTable,
  wikiPageTable,
  wikiRevisionTable,
} from "../database/schema";
import { validateWorkspaceAccess } from "../utils/validate-workspace-access";
import type { wikiPageMetaSchema } from "./response";
import type { z } from "../openapi";

export type WikiPageRow = typeof wikiPageTable.$inferSelect;

export type WikiPageMeta = z.infer<typeof wikiPageMetaSchema>;

export function toPageMeta(row: WikiPageRow): WikiPageMeta {
  const { content: _content, searchVector: _searchVector, ...meta } = row;
  return {
    ...meta,
    type: meta.type as WikiPageMeta["type"],
    visibility: meta.visibility as WikiPageMeta["visibility"],
    parentId: meta.parentId ?? null,
    trashedAt: meta.trashedAt ?? null,
    trashedBy: meta.trashedBy ?? null,
  };
}

export function toPageFull(
  row: WikiPageRow,
  collection?:
    | typeof import("../database/schema").wikiCollectionTable.$inferSelect
    | null,
) {
  return {
    ...toPageMeta(row),
    content: row.content,
    collection: collection ?? null,
  };
}

export function getAuthorName(c: Context): string {
  const user = c.get("user") as User | null;
  if (!user) return "";
  const name = (user as { name?: string | null }).name;
  return typeof name === "string" ? name : "";
}

export function assertPageAccess(page: WikiPageRow, userId: string): void {
  if (page.visibility === "private" && page.ownerId !== userId) {
    throw new HTTPException(403, { message: "This page is private" });
  }
}

export async function getReadablePage(
  pageId: string,
  userId: string,
  options?: { includeTrash?: boolean },
): Promise<WikiPageRow> {
  const page = await db.query.wikiPageTable.findFirst({
    where: eq(wikiPageTable.id, pageId),
  });

  if (!page) {
    throw new HTTPException(404, { message: "Page not found" });
  }

  if (page.trashedAt && !options?.includeTrash) {
    throw new HTTPException(404, { message: "Page not found" });
  }

  assertPageAccess(page, userId);
  return page;
}

async function resolveWorkspaceFromPage(pageId: string): Promise<string> {
  const [page] = await db
    .select({ workspaceId: wikiPageTable.workspaceId })
    .from(wikiPageTable)
    .where(eq(wikiPageTable.id, pageId))
    .limit(1);
  if (!page) {
    throw new HTTPException(404, { message: "Page not found" });
  }
  return page.workspaceId;
}

async function assertWorkspace(
  c: Context,
  workspaceId: string,
  notFoundMessage: string,
): Promise<void> {
  const userId = c.get("userId");
  if (!userId) {
    throw new HTTPException(401, { message: "Unauthorized" });
  }
  await validateWorkspaceAccess(userId, workspaceId, c.get("apiKey")?.id, {
    notFoundMessage,
  });
  c.set("workspaceId", workspaceId);
}

export function workspaceAccessFromPage(idKey = "id") {
  return async (c: Context, next: Next) => {
    const id = c.req.param(idKey);
    if (!id) {
      throw new HTTPException(400, {
        message: "Page ID could not be determined",
      });
    }
    const workspaceId = await resolveWorkspaceFromPage(id);
    await assertWorkspace(c, workspaceId, "Page not found");
    return next();
  };
}

export function workspaceAccessFromComment(idKey = "commentId") {
  return async (c: Context, next: Next) => {
    const id = c.req.param(idKey);
    if (!id) {
      throw new HTTPException(400, {
        message: "Comment ID could not be determined",
      });
    }
    const [comment] = await db
      .select({ pageId: wikiCommentTable.pageId })
      .from(wikiCommentTable)
      .where(eq(wikiCommentTable.id, id))
      .limit(1);
    if (!comment) {
      throw new HTTPException(404, { message: "Comment not found" });
    }
    const workspaceId = await resolveWorkspaceFromPage(comment.pageId);
    await assertWorkspace(c, workspaceId, "Comment not found");
    return next();
  };
}

export function workspaceAccessFromRevision(idKey = "revisionId") {
  return async (c: Context, next: Next) => {
    const id = c.req.param(idKey);
    if (!id) {
      throw new HTTPException(400, {
        message: "Revision ID could not be determined",
      });
    }
    const [revision] = await db
      .select({ pageId: wikiRevisionTable.pageId })
      .from(wikiRevisionTable)
      .where(eq(wikiRevisionTable.id, id))
      .limit(1);
    if (!revision) {
      throw new HTTPException(404, { message: "Revision not found" });
    }
    const workspaceId = await resolveWorkspaceFromPage(revision.pageId);
    await assertWorkspace(c, workspaceId, "Revision not found");
    return next();
  };
}
