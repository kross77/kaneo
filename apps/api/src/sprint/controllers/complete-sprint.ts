import { and, eq, ne, notInArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  columnTable,
  projectTable,
  sprintTable,
  taskTable,
} from "../../database/schema";
import { publishEvent } from "../../events";

async function completeSprint({
  id,
  destination,
  destinationSprintId,
}: {
  id: string;
  destination?: "backlog";
  destinationSprintId?: string;
}) {
  const completed = await db.transaction(async (tx) => {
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
        message: "Sprint is already completed",
      });
    }

    if (sprint.status !== "active") {
      throw new HTTPException(409, {
        message: "Only an active sprint can be completed",
      });
    }

    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(1526, hashtext(${sprint.projectId}))`,
    );

    const [project] = await tx
      .select({ id: projectTable.id })
      .from(projectTable)
      .where(eq(projectTable.id, sprint.projectId))
      .for("update");
    if (!project) {
      throw new HTTPException(404, { message: "Project not found" });
    }

    let targetSprintId: string | null = null;
    if (destinationSprintId) {
      if (destinationSprintId === sprint.id) {
        throw new HTTPException(400, {
          message:
            "Cannot move incomplete tasks into the sprint being completed",
        });
      }

      const [target] = await tx
        .select()
        .from(sprintTable)
        .where(
          and(
            eq(sprintTable.id, destinationSprintId),
            eq(sprintTable.projectId, sprint.projectId),
          ),
        )
        .limit(1);

      if (!target) {
        throw new HTTPException(404, {
          message: "Destination sprint not found",
        });
      }

      if (target.status === "completed") {
        throw new HTTPException(409, {
          message: "Destination sprint is already completed",
        });
      }

      targetSprintId = target.id;
    } else if (destination != null && destination !== "backlog") {
      throw new HTTPException(400, { message: "Invalid destination" });
    }

    const finalColumns = await tx
      .select({ slug: columnTable.slug })
      .from(columnTable)
      .where(
        and(
          eq(columnTable.projectId, sprint.projectId),
          eq(columnTable.isFinal, true),
        ),
      );

    const finalSlugs = finalColumns.map((column) => column.slug);

    const incompleteCondition =
      finalSlugs.length > 0
        ? and(
            eq(taskTable.sprintId, sprint.id),
            ne(taskTable.status, "archived"),
            notInArray(taskTable.status, finalSlugs),
          )
        : and(
            eq(taskTable.sprintId, sprint.id),
            ne(taskTable.status, "archived"),
          );

    await tx
      .update(taskTable)
      .set({
        status: "planned",
        columnId: null,
        sprintId: targetSprintId,
      })
      .where(incompleteCondition);

    const [updated] = await tx
      .update(sprintTable)
      .set({
        status: "completed",
        completedAt: new Date(),
      })
      .where(eq(sprintTable.id, id))
      .returning();

    if (!updated) {
      throw new HTTPException(500, { message: "Failed to complete sprint" });
    }

    return updated;
  });

  await publishEvent("project.updated", { projectId: completed.projectId });

  return completed;
}

export default completeSprint;
