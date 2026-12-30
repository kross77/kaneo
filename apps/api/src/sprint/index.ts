import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createSprint from "./controllers/create-sprint";
import deleteSprint from "./controllers/delete-sprint";
import getSprintsByProject from "./controllers/get-sprints-by-project";
import updateSprint from "./controllers/update-sprint";
import { sprintListSchema, sprintSchema } from "./response";
import {
  createSprintBody,
  projectIdParam,
  sprintIdParam,
  updateSprintBody,
} from "./schema";

const getSprintsRoute = createRoute({
  method: "get",
  operationId: "getSprintsByProject",
  path: "/project/{projectId}",
  tags: ["Sprints"],
  summary: "Get sprints",
  description: "Get all sprints for a project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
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
  path: "/",
  tags: ["Sprints"],
  summary: "Create sprint",
  description: "Create a sprint in a project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createSprintBody } },
    },
  },
  responses: {
    200: jsonResponse("The created sprint", sprintSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const updateSprintRoute = createRoute({
  method: "patch",
  operationId: "updateSprint",
  path: "/{id}",
  tags: ["Sprints"],
  summary: "Update sprint",
  description: "Update a sprint's name or dates.",
  middleware: [
    workspaceAccess.fromSprint("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: sprintIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateSprintBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated sprint", sprintSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Sprint not found"),
  },
});

const deleteSprintRoute = createRoute({
  method: "delete",
  operationId: "deleteSprint",
  path: "/{id}",
  tags: ["Sprints"],
  summary: "Delete sprint",
  description:
    "Delete a sprint. Tasks in that sprint stay in the project and become unsprinted.",
  middleware: [
    workspaceAccess.fromSprint("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: sprintIdParam },
  responses: {
    200: jsonResponse("The deleted sprint", sprintSchema),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Sprint not found"),
  },
});

const sprint = apiRouter()
  .openapi(getSprintsRoute, async (c) =>
    c.json(await getSprintsByProject(c.req.valid("param").projectId), 200),
  )
  .openapi(createSprintRoute, async (c) => {
    const { projectId, name, startDate, endDate } = c.req.valid("json");
    return c.json(await createSprint(projectId, name, startDate, endDate), 200);
  })
  .openapi(updateSprintRoute, async (c) =>
    c.json(
      await updateSprint(c.req.valid("param").id, c.req.valid("json")),
      200,
    ),
  )
  .openapi(deleteSprintRoute, async (c) =>
    c.json(await deleteSprint(c.req.valid("param").id), 200),
  );

export default sprint;
