import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

export const sprintStatusSchema = z
  .enum(["planned", "active", "completed"])
  .openapi({ description: "Sprint lifecycle status." });

export const sprintSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    name: z.string(),
    status: sprintStatusSchema,
    position: z.number(),
    startDate: responseTimestamp,
    endDate: responseTimestamp,
    completedAt: nullableResponseTimestamp,
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("Sprint");

export const sprintListSchema = z.array(sprintSchema);
