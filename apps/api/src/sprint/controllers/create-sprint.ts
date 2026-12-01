import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectTable, sprintTable } from "../../database/schema";
import { publishEvent } from "../../events";

async function createSprint({
  projectId,
  name,
  startDate,
  endDate,
}: {
  projectId: string;
  name: string;
  startDate: Date;
  endDate: Date;
}) {
  if (endDate.getTime() < startDate.getTime()) {
    throw new HTTPException(400, {
      message: "Sprint end date must be on or after the start date",
    });
  }

  const created = await db.transaction(async (tx) => {
    const [project] = await tx
      .select({ id: projectTable.id })
      .from(projectTable)
      .where(eq(projectTable.id, projectId))
      .for("update");
    if (!project) {
      throw new HTTPException(404, { message: "Project not found" });
    }

    const existing = await tx
      .select({ position: sprintTable.position })
      .from(sprintTable)
      .where(eq(sprintTable.projectId, projectId));

    const [row] = await tx
      .insert(sprintTable)
      .values({
        projectId,
        name: name.trim(),
        status: "planned",
        position: Math.max(-1, ...existing.map((s) => s.position)) + 1,
        startDate,
        endDate,
      })
      .returning();

    return row;
  });

  if (!created) {
    throw new HTTPException(500, { message: "Failed to create sprint" });
  }

  await publishEvent("project.updated", { projectId });

  return created;
}

export default createSprint;
