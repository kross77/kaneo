import { and, eq, isNull, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { projectTable, wikiPageTable } from "../database/schema";
import { projectAccessCondition } from "../project-access/project-access-condition";

/** Shared wiki pages have no project. A project wiki is every page tied to it. */
export function wikiProjectCondition(projectId: string | null): SQL {
  return projectId
    ? eq(wikiPageTable.projectId, projectId)
    : isNull(wikiPageTable.projectId);
}

export async function assertProjectInWorkspace(
  workspaceId: string,
  projectId: string,
  userId: string,
) {
  const project = await db.query.projectTable.findFirst({
    where: and(
      eq(projectTable.id, projectId),
      eq(projectTable.workspaceId, workspaceId),
      projectAccessCondition(userId, projectTable.id),
    ),
    columns: { id: true },
  });

  if (!project) {
    throw new HTTPException(404, { message: "Project not found" });
  }
}

export async function wikiScopeCondition(
  workspaceId: string,
  userId: string,
  projectId: string | null,
): Promise<SQL> {
  if (projectId) {
    await assertProjectInWorkspace(workspaceId, projectId, userId);
  }
  return wikiProjectCondition(projectId);
}
