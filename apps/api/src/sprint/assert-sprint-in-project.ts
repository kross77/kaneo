import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { sprintTable } from "../database/schema";

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function assertSprintInProject(
  sprintId: string,
  projectId: string,
  database: Database = db,
) {
  const [sprint] = await database
    .select({ id: sprintTable.id })
    .from(sprintTable)
    .where(
      and(eq(sprintTable.id, sprintId), eq(sprintTable.projectId, projectId)),
    )
    .limit(1);

  if (!sprint) {
    throw new HTTPException(400, {
      message: "Sprint does not belong to this project",
    });
  }
}
