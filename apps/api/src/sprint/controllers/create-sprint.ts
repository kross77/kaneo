import { and, eq, max } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectTable, sprintTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { claimSprintNumber } from "../claim-sprint-number";
import { normalizeSprintName, parseSprintDates } from "../parse-sprint-dates";

async function createSprint(
  projectId: string,
  name: string,
  startDate?: string | null,
  endDate?: string | null,
) {
  const sprintName = normalizeSprintName(name);
  const dates = parseSprintDates(startDate, endDate);

  const [project] = await db
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(eq(projectTable.id, projectId))
    .limit(1);

  if (!project) {
    throw new HTTPException(404, { message: "Project not found" });
  }

  const [existing] = await db
    .select({ id: sprintTable.id })
    .from(sprintTable)
    .where(
      and(
        eq(sprintTable.projectId, projectId),
        eq(sprintTable.name, sprintName),
      ),
    )
    .limit(1);

  if (existing) {
    throw new HTTPException(400, {
      message: "A sprint with this name already exists",
    });
  }

  const created = await db.transaction(async (tx) => {
    const [maxPositionResult] = await tx
      .select({ maxPosition: max(sprintTable.position) })
      .from(sprintTable)
      .where(eq(sprintTable.projectId, projectId));
    const number = await claimSprintNumber(projectId, tx);
    const [sprint] = await tx
      .insert(sprintTable)
      .values({
        projectId,
        name: sprintName,
        number,
        startDate: dates.startDate ?? null,
        endDate: dates.endDate ?? null,
        position: (maxPositionResult?.maxPosition ?? 0) + 1,
      })
      .returning();
    return sprint;
  });

  if (!created) {
    throw new HTTPException(500, { message: "Failed to create sprint" });
  }

  await publishEvent("project.updated", { projectId });
  return created;
}

export default createSprint;
