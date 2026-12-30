import { Timer } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ContextMenuCheckboxItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { useUpdateTaskSprint } from "@/hooks/mutations/task/use-update-task-sprint";
import { useGetSprints } from "@/hooks/queries/sprint/use-get-sprints";
import { toast } from "@/lib/toast";
import useProjectStore from "@/store/project";
import type Task from "@/types/task";

export function SprintSubmenu({ task }: { task: Task }) {
  const { t } = useTranslation();
  const storedSprints = useProjectStore((state) =>
    state.project?.id === task.projectId ? state.project.sprints : undefined,
  );
  const { data } = useGetSprints(task.projectId);
  const { mutateAsync: updateTaskSprint } = useUpdateTaskSprint();
  const openSprints = (data ?? storedSprints ?? []).filter(
    (sprint) => sprint.status !== "completed",
  );

  const changeSprint = async (sprintId: string | null) => {
    try {
      await updateTaskSprint({
        taskId: task.id,
        projectId: task.projectId,
        sprintId,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("tasks:sprints.assignError"),
      );
    }
  };

  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <Timer className="size-3.5 text-muted-foreground" />
        <span>{t("tasks:sprints.label")}</span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="w-56">
        <ContextMenuCheckboxItem
          checked={!task.sprintId}
          onCheckedChange={() => changeSprint(null)}
          closeOnClick
        >
          {t("tasks:sprints.noSprint")}
        </ContextMenuCheckboxItem>
        {openSprints.map((sprint) => (
          <ContextMenuCheckboxItem
            key={sprint.id}
            checked={task.sprintId === sprint.id}
            onCheckedChange={() => changeSprint(sprint.id)}
            closeOnClick
          >
            <span>
              {sprint.status === "active"
                ? `${sprint.name} (${t("tasks:sprints.activeBadge")})`
                : sprint.name}
            </span>
          </ContextMenuCheckboxItem>
        ))}
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}
