import { z } from "../openapi";

export const projectIdParam = z.object({ projectId: z.string() });

export const sprintParam = z.object({ id: z.string() });

export const createSprintBody = z.object({
  name: z.string().min(1),
  startDate: z.string().openapi({ description: "ISO date or datetime." }),
  endDate: z.string().openapi({ description: "ISO date or datetime." }),
});

export const updateSprintBody = z.object({
  name: z.string().min(1).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const completeSprintBody = z
  .object({
    destination: z.literal("backlog").optional(),
    destinationSprintId: z.string().optional(),
  })
  .refine(
    (body) =>
      (body.destination === "backlog" && !body.destinationSprintId) ||
      (body.destinationSprintId != null && body.destination == null) ||
      (body.destination == null && body.destinationSprintId == null),
    {
      message:
        'Provide destination: "backlog", destinationSprintId, or omit both to default to backlog',
    },
  );
