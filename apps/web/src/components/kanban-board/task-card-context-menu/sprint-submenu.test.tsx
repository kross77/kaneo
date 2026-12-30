import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type Sprint from "@/types/sprint";
import type Task from "@/types/task";
import { SprintSubmenu } from "./sprint-submenu";

const updateTaskSprint = vi.fn();
const sprintsQuery = vi.fn((): { data: Sprint[] | undefined } => ({
  data: undefined,
}));
const storedProject = vi.fn(
  (): { id: string; sprints?: Sprint[] } | undefined => undefined,
);

vi.mock("@/hooks/mutations/task/use-update-task-sprint", () => ({
  useUpdateTaskSprint: () => ({ mutateAsync: updateTaskSprint }),
}));

vi.mock("@/hooks/queries/sprint/use-get-sprints", () => ({
  useGetSprints: () => sprintsQuery(),
}));

vi.mock("@/store/project", () => ({
  default: (
    selector: (state: {
      project: { id: string; sprints?: Sprint[] } | undefined;
    }) => unknown,
  ) => selector({ project: storedProject() }),
}));

vi.mock("@/components/ui/context-menu", () => ({
  ContextMenuSub: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuSubContent: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuSubTrigger: ({
    children,
  }: {
    children: React.ReactNode;
  }): React.JSX.Element => <div>{children}</div>,
  ContextMenuCheckboxItem: ({
    children,
    onCheckedChange,
  }: {
    children: React.ReactNode;
    onCheckedChange?: () => void;
  }): React.JSX.Element => (
    <button type="button" onClick={onCheckedChange}>
      {children}
    </button>
  ),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sprintsQuery.mockReturnValue({ data: undefined });
  storedProject.mockReturnValue(undefined);
});

const task = {
  id: "task-1",
  title: "Test task",
  number: 1,
  description: null,
  status: "to-do",
  priority: null,
  startDate: null,
  dueDate: null,
  position: 1,
  createdAt: "2026-08-05T00:00:00.000Z",
  userId: null,
  assigneeId: null,
  assigneeName: null,
  projectId: "project-1",
  sprintId: null,
} as const satisfies Task;

function sprint(
  overrides: Partial<Sprint> & Pick<Sprint, "id" | "name" | "status">,
): Sprint {
  return {
    projectId: "project-1",
    position: 1,
    startDate: "2026-12-01T00:00:00.000Z",
    endDate: "2026-12-14T00:00:00.000Z",
    completedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("SprintSubmenu", () => {
  it("lists planned and active sprints and hides completed ones", () => {
    sprintsQuery.mockReturnValue({
      data: [
        sprint({ id: "sprint-planned", name: "Sprint 2", status: "planned" }),
        sprint({ id: "sprint-active", name: "Sprint 1", status: "active" }),
        sprint({
          id: "sprint-done",
          name: "Sprint 0",
          status: "completed",
        }),
      ],
    });

    render(<SprintSubmenu task={task} />);

    expect(screen.getByText("tasks:sprints.label")).toBeInTheDocument();
    expect(screen.getByText("tasks:sprints.noSprint")).toBeInTheDocument();
    expect(screen.getByText("Sprint 2")).toBeInTheDocument();
    expect(
      screen.getByText("Sprint 1 (tasks:sprints.activeBadge)"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sprint 0")).not.toBeInTheDocument();
  });

  it("falls back to project sprints while the list is loading", () => {
    storedProject.mockReturnValue({
      id: "project-1",
      sprints: [
        sprint({ id: "sprint-planned", name: "Sprint 2", status: "planned" }),
        sprint({
          id: "sprint-done",
          name: "Sprint 0",
          status: "completed",
        }),
      ],
    });

    render(<SprintSubmenu task={task} />);

    expect(screen.getByText("Sprint 2")).toBeInTheDocument();
    expect(screen.queryByText("Sprint 0")).not.toBeInTheDocument();
  });

  it("assigns the selected open sprint", () => {
    sprintsQuery.mockReturnValue({
      data: [
        sprint({ id: "sprint-planned", name: "Sprint 2", status: "planned" }),
      ],
    });

    render(<SprintSubmenu task={task} />);
    fireEvent.click(screen.getByRole("button", { name: "Sprint 2" }));

    expect(updateTaskSprint).toHaveBeenCalledWith({
      taskId: task.id,
      projectId: task.projectId,
      sprintId: "sprint-planned",
    });
  });
});
