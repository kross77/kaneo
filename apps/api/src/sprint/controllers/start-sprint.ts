import { and, asc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  columnTable,
  projectTable,
  sprintTable,
  taskTable,
} from "../../database/schema";
import { publishEvent } from "../../events";

async function startSprint(id: string) {
  const started = await db.transaction(async (tx) => {
    const [sprint] = await tx
      .select()
      .from(sprintTable)
      .where(eq(sprintTable.id, id))
      .for("update");

    if (!sprint) {
      throw new HTTPException(404, { message: "Sprint not found" });
    }

    if (sprint.status === "completed") {
      throw new HTTPException(409, {
        message: "Completed sprints cannot be started",
      });
    }

    if (sprint.status === "active") {
      return sprint;
    }

    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(1526, hashtext(${sprint.projectId}))`,
    );

    const [active] = await tx
      .select({ id: sprintTable.id })
      .from(sprintTable)
      .where(
        and(
          eq(sprintTable.projectId, sprint.projectId),
          eq(sprintTable.status, "active"),
        ),
      )
      .limit(1);

    if (active) {
      throw new HTTPException(409, {
        message: "Another sprint is already active in this project",
      });
    }

    const [project] = await tx
      .select({ id: projectTable.id })
      .from(projectTable)
      .where(eq(projectTable.id, sprint.projectId))
      .for("update");
    if (!project) {
      throw new HTTPException(404, { message: "Project not found" });
    }

    const columns = await tx
      .select()
      .from(columnTable)
      .where(eq(columnTable.projectId, sprint.projectId))
      .orderBy(asc(columnTable.position));

    const todoColumn =
      columns.find((column) => column.slug === "to-do") ??
      columns.find((column) => !column.isFinal);

    if (!todoColumn) {
      throw new HTTPException(409, {
        message: "Project has no open column to move planned sprint tasks into",
      });
    }

    await tx
      .update(taskTable)
      .set({
        status: todoColumn.slug,
        columnId: todoColumn.id,
      })
      .where(
        and(eq(taskTable.sprintId, sprint.id), eq(taskTable.status, "planned")),
      );

    const [updated] = await tx
      .update(sprintTable)
      .set({ status: "active" })
      .where(eq(sprintTable.id, id))
      .returning();

    if (!updated) {
      throw new HTTPException(500, { message: "Failed to start sprint" });
    }

    return updated;
  });

  await publishEvent("project.updated", { projectId: started.projectId });

  return started;
}

export default startSprint;
