import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

describe("sprints API", () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  async function createFixture() {
    const member = await createWorkspaceMember({ role: "admin" });
    const { project } = await createProjectFixture({
      workspaceId: member.workspace.id,
      slug: "ROU",
    });
    mockAuthenticatedSession(member.user);
    const { app } = createApp();
    return { app, project };
  }

  it("numbers sprints per project and assigns them to tasks", async () => {
    const { app, project } = await createFixture();

    const first = await app.request("/api/sprint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.id, name: "Sprint 1" }),
    });
    expect(first.status).toBe(200);
    const sprint = await first.json();
    expect(sprint.number).toBe(1);

    const second = await app.request("/api/sprint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.id, name: "Sprint 2" }),
    });
    expect(second.status).toBe(200);
    expect((await second.json()).number).toBe(2);

    const createdTask = await app.request(`/api/task/${project.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Improve users.labible.cloud",
        description: "",
        priority: "medium",
        status: "to-do",
        sprintId: sprint.id,
      }),
    });
    expect(createdTask.status).toBe(200);
    const task = await createdTask.json();
    expect(task.sprintId).toBe(sprint.id);

    const listed = await app.request(`/api/task/tasks/${project.id}`);
    expect(listed.status).toBe(200);
    const board = await listed.json();
    const boardTask = board.data.columns
      .flatMap((column: { tasks: Array<{ id: string }> }) => column.tasks)
      .find((item: { id: string }) => item.id === task.id);
    expect(boardTask).toMatchObject({
      sprintId: sprint.id,
      sprintNumber: 1,
    });

    const deleted = await app.request(`/api/sprint/${sprint.id}`, {
      method: "DELETE",
    });
    expect(deleted.status).toBe(200);

    const [remaining] = await db
      .select({ sprintId: schema.taskTable.sprintId })
      .from(schema.taskTable)
      .where(eq(schema.taskTable.id, task.id));
    expect(remaining?.sprintId).toBeNull();
  });

  it("rejects a sprint from another project", async () => {
    const { app, project } = await createFixture();
    const other = await createProjectFixture({
      workspaceId: (
        await db
          .select({ workspaceId: schema.projectTable.workspaceId })
          .from(schema.projectTable)
          .where(eq(schema.projectTable.id, project.id))
      )[0]!.workspaceId,
      slug: "OTH",
    });

    const created = await app.request("/api/sprint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: other.project.id, name: "Other" }),
    });
    const sprint = await created.json();

    const taskResponse = await app.request(`/api/task/${project.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Wrong sprint",
        description: "",
        priority: "low",
        status: "to-do",
        sprintId: sprint.id,
      }),
    });
    expect(taskResponse.status).toBe(400);
  });
});
