import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { sprintTable } from "../../database/schema";
import { publishEvent } from "../../events";

async function updateSprint(
  id: string,
  updates: {
    name?: string;
    startDate?: Date;
    endDate?: Date;
  },
) {
  const [existing] = await db
    .select()
    .from(sprintTable)
    .where(eq(sprintTable.id, id))
    .limit(1);

  if (!existing) {
    throw new HTTPException(404, { message: "Sprint not found" });
  }

  if (existing.status === "completed") {
    throw new HTTPException(409, {
      message: "Completed sprints cannot be edited",
    });
  }

  const nextStart = updates.startDate ?? existing.startDate;
  const nextEnd = updates.endDate ?? existing.endDate;

  if (nextEnd.getTime() < nextStart.getTime()) {
    throw new HTTPException(400, {
      message: "Sprint end date must be on or after the start date",
    });
  }

  const [updated] = await db
    .update(sprintTable)
    .set({
      ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
      ...(updates.startDate !== undefined
        ? { startDate: updates.startDate }
        : {}),
      ...(updates.endDate !== undefined ? { endDate: updates.endDate } : {}),
    })
    .where(eq(sprintTable.id, id))
    .returning();

  if (!updated) {
    throw new HTTPException(500, { message: "Failed to update sprint" });
  }

  await publishEvent("project.updated", { projectId: updated.projectId });

  return updated;
}

export default updateSprint;
