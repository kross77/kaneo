import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import {
  validateAndParseDate,
  validateDateRange,
} from "../utils/validate-dates";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import completeSprint from "./controllers/complete-sprint";
import createSprint from "./controllers/create-sprint";
import listSprints from "./controllers/list-sprints";
import startSprint from "./controllers/start-sprint";
import updateSprint from "./controllers/update-sprint";
import { sprintListSchema, sprintSchema } from "./response";
import {
  completeSprintBody,
  createSprintBody,
  projectIdParam,
  sprintParam,
  updateSprintBody,
} from "./schema";

const listSprintsRoute = createRoute({
  method: "get",
  operationId: "listSprints",
  path: "/{projectId}",
  tags: ["Sprints"],
  summary: "List sprints",
  description: "List a project's sprints ordered by position and start date.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"], task: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("List of sprints", sprintListSchema),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const createSprintRoute = createRoute({
  method: "post",
  operationId: "createSprint",
  path: "/{projectId}",
  tags: ["Sprints"],
  summary: "Create sprint",
  description: "Create a planned sprint with a start and end date.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createSprintBody } },
    },
  },
  responses: {
    200: jsonResponse("The created sprint", sprintSchema),
    400: errorResponse("Invalid body or date range"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const updateSprintRoute = createRoute({
  method: "put",
  operationId: "updateSprint",
  path: "/{id}",
  tags: ["Sprints"],
  summary: "Update sprint",
  description:
    "Rename a sprint or change its dates. Completed sprints cannot be edited.",
  middleware: [
    workspaceAccess.fromSprint("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: sprintParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateSprintBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated sprint", sprintSchema),
    400: errorResponse("Invalid body or date range"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Sprint not found"),
    409: errorResponse("Completed sprints cannot be edited"),
  },
});

const startSprintRoute = createRoute({
  method: "post",
  operationId: "startSprint",
  path: "/{id}/start",
  tags: ["Sprints"],
  summary: "Start sprint",
  description:
    "Make this sprint the project's only active sprint. Planned tasks in the sprint move to the to-do column.",
  middleware: [
    workspaceAccess.fromSprint("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: sprintParam },
  responses: {
    200: jsonResponse("The active sprint", sprintSchema),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Sprint not found"),
    409: errorResponse(
      "Another sprint is already active, or the sprint cannot be started",
    ),
  },
});

const completeSprintRoute = createRoute({
  method: "post",
  operationId: "completeSprint",
  path: "/{id}/complete",
  tags: ["Sprints"],
  summary: "Complete sprint",
  description:
    "Complete the active sprint. Incomplete tasks move to the backlog or another open sprint; done tasks keep the completed sprint.",
  middleware: [
    workspaceAccess.fromSprint("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: sprintParam,
    body: {
      required: true,
      content: { "application/json": { schema: completeSprintBody } },
    },
  },
  responses: {
    200: jsonResponse("The completed sprint", sprintSchema),
    400: errorResponse("Invalid destination"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Sprint or destination sprint not found"),
    409: errorResponse("Sprint is not active or destination is completed"),
  },
});

const sprint = apiRouter()
  .openapi(listSprintsRoute, async (c) =>
    c.json(await listSprints(c.req.valid("param").projectId), 200),
  )
  .openapi(createSprintRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { name, startDate, endDate } = c.req.valid("json");
    const parsedStart = validateAndParseDate(startDate, "startDate");
    const parsedEnd = validateAndParseDate(endDate, "endDate");
    validateDateRange(parsedStart, parsedEnd);
    return c.json(
      await createSprint({
        projectId,
        name,
        startDate: parsedStart,
        endDate: parsedEnd,
      }),
      200,
    );
  })
  .openapi(updateSprintRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { name, startDate, endDate } = c.req.valid("json");
    const parsedStart =
      startDate !== undefined
        ? validateAndParseDate(startDate, "startDate")
        : undefined;
    const parsedEnd =
      endDate !== undefined
        ? validateAndParseDate(endDate, "endDate")
        : undefined;
    if (parsedStart || parsedEnd) {
      validateDateRange(parsedStart, parsedEnd);
    }
    return c.json(
      await updateSprint(id, {
        name,
        startDate: parsedStart,
        endDate: parsedEnd,
      }),
      200,
    );
  })
  .openapi(startSprintRoute, async (c) =>
    c.json(await startSprint(c.req.valid("param").id), 200),
  )
  .openapi(completeSprintRoute, async (c) => {
    const { id } = c.req.valid("param");
    const body = c.req.valid("json");
    return c.json(
      await completeSprint({
        id,
        destination: body.destination,
        destinationSprintId: body.destinationSprintId,
      }),
      200,
    );
  });

export default sprint;
