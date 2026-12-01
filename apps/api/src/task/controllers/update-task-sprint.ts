import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { withLockedTask } from "./with-locked-task";
import { sprintTable, taskTable } from "../../database/schema";
import { publishEvent } from "../../events";

async function updateTaskSprint({
  id,
  sprintId,
  currentUserId,
}: {
  id: string;
  sprintId: string | null;
  currentUserId: string;
}) {
  const { before: existingTask, after: updatedTask } = await withLockedTask(
    id,
    async (tx, existingTask) => {
      if (sprintId) {
        const [sprint] = await tx
          .select({
            id: sprintTable.id,
            status: sprintTable.status,
            projectId: sprintTable.projectId,
          })
          .from(sprintTable)
          .where(eq(sprintTable.id, sprintId))
          .limit(1);

        if (!sprint) {
          throw new HTTPException(404, { message: "Sprint not found" });
        }

        if (sprint.projectId !== existingTask.projectId) {
          throw new HTTPException(400, {
            message: "Sprint belongs to a different project",
          });
        }

        if (sprint.status === "completed") {
          throw new HTTPException(409, {
            message: "Cannot assign a task to a completed sprint",
          });
        }
      }

      const [updatedTask] = await tx
        .update(taskTable)
        .set({ sprintId })
        .where(eq(taskTable.id, id))
        .returning();

      if (!updatedTask) {
        throw new HTTPException(500, {
          message: "Failed to update task sprint",
        });
      }

      return updatedTask;
    },
  );

  if (existingTask.sprintId !== updatedTask.sprintId) {
    await publishEvent("task.updated", {
      taskId: updatedTask.id,
      projectId: updatedTask.projectId,
      userId: currentUserId,
    });
  }

  return updatedTask;
}

export default updateTaskSprint;
