import { z } from "../openapi";

export const projectIdParam = z.object({
  projectId: z.string(),
});

export const sprintIdParam = z.object({
  id: z.string(),
});

export const createSprintBody = z.object({
  projectId: z.string(),
  name: z.string(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
});

export const updateSprintBody = z
  .object({
    name: z.string().optional(),
    startDate: z.string().nullable().optional(),
    endDate: z.string().nullable().optional(),
  })
  .refine(
    (changes) => Object.keys(changes).length > 0,
    "Provide at least one sprint field",
  );
