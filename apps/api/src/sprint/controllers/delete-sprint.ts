import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { sprintTable } from "../../database/schema";
import { publishEvent } from "../../events";

async function deleteSprint(id: string) {
  const [deleted] = await db
    .delete(sprintTable)
    .where(eq(sprintTable.id, id))
    .returning();

  if (!deleted) {
    throw new HTTPException(404, { message: "Sprint not found" });
  }

  await publishEvent("project.updated", { projectId: deleted.projectId });
  return deleted;
}

export default deleteSprint;
