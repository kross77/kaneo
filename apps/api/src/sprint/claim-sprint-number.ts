import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { projectTable } from "../database/schema";

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function claimSprintNumber(
  projectId: string,
  dbOrTx: DbOrTx = db,
) {
  const [updated] = await dbOrTx
    .update(projectTable)
    .set({
      lastSprintNumber: sql`${projectTable.lastSprintNumber} + 1`,
    })
    .where(eq(projectTable.id, projectId))
    .returning({ lastSprintNumber: projectTable.lastSprintNumber });

  if (!updated) {
    throw new HTTPException(404, { message: "Project not found" });
  }

  return updated.lastSprintNumber;
}
