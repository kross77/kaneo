import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

export const sprintSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    name: z.string(),
    number: z.number().openapi({
      description:
        "Per-project sprint counter shown as S-{projectSlug}-{number}.",
    }),
    startDate: nullableResponseTimestamp,
    endDate: nullableResponseTimestamp,
    position: z.number(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("Sprint");

export const sprintListSchema = z.array(sprintSchema);
