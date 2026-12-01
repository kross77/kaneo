import type { ProjectWithTasks } from "@/types/project";

export function filterProjectByActiveSprint(
  project: ProjectWithTasks,
  activeSprintId: string,
): ProjectWithTasks {
  return {
    ...project,
    columns: project.columns.map((column) => ({
      ...column,
      tasks: column.tasks.filter((task) => task.sprintId === activeSprintId),
    })),
    plannedTasks: project.plannedTasks.filter(
      (task) => task.sprintId === activeSprintId,
    ),
    archivedTasks: project.archivedTasks,
  };
}
