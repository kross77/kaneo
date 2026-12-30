import { and, eq, ne } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { sprintTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { validateDateRange } from "../../utils/validate-dates";
import { normalizeSprintName, parseSprintDates } from "../parse-sprint-dates";

async function updateSprint(
  id: string,
  input: {
    name?: string;
    startDate?: string | null;
    endDate?: string | null;
  },
) {
  const [sprint] = await db
    .select()
    .from(sprintTable)
    .where(eq(sprintTable.id, id))
    .limit(1);

  if (!sprint) {
    throw new HTTPException(404, { message: "Sprint not found" });
  }

  const name =
    input.name === undefined ? sprint.name : normalizeSprintName(input.name);
  const dates = parseSprintDates(input.startDate, input.endDate);
  const startDate =
    dates.startDate === undefined ? sprint.startDate : dates.startDate;
  const endDate = dates.endDate === undefined ? sprint.endDate : dates.endDate;
  validateDateRange(startDate, endDate);

  if (name !== sprint.name) {
    const [existing] = await db
      .select({ id: sprintTable.id })
      .from(sprintTable)
      .where(
        and(
          eq(sprintTable.projectId, sprint.projectId),
          eq(sprintTable.name, name),
          ne(sprintTable.id, id),
        ),
      )
      .limit(1);
    if (existing) {
      throw new HTTPException(400, {
        message: "A sprint with this name already exists",
      });
    }
  }

  const [updated] = await db
    .update(sprintTable)
    .set({ name, startDate, endDate })
    .where(eq(sprintTable.id, id))
    .returning();

  if (!updated) {
    throw new HTTPException(500, { message: "Failed to update sprint" });
  }

  await publishEvent("project.updated", { projectId: sprint.projectId });
  return updated;
}

export default updateSprint;
