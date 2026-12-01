import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionMenu } from "@/components/common/option-menu/option-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useUpdateTaskSprint } from "@/hooks/mutations/task/use-update-task-sprint";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import useProjectStore from "@/store/project";
import type Task from "@/types/task";

type TaskSprintPopoverProps = {
  task: Task;
  children: React.ReactNode;
};

export default function TaskSprintPopover({
  task,
  children,
}: TaskSprintPopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { mutateAsync: updateTaskSprint } = useUpdateTaskSprint();
  const { canUpdateTasks } = useWorkspacePermission();
  const project = useProjectStore((state) =>
    state.project?.id === task.projectId ? state.project : null,
  );
  const sprints = (project?.sprints ?? []).filter(
    (sprint) => sprint.status !== "completed",
  );

  if (!canUpdateTasks()) return <>{children}</>;

  const changeSprint = async (sprintId: string | null) => {
    setOpen(false);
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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <OptionMenu
          label={t("tasks:sprints.label")}
          placeholder={t("tasks:sprints.searchPlaceholder")}
          options={[
            {
              value: "",
              label: t("tasks:sprints.noSprint"),
              selected: !task.sprintId,
            },
            ...sprints.map((sprint) => ({
              value: sprint.id,
              label:
                sprint.status === "active"
                  ? `${sprint.name} (${t("tasks:sprints.activeBadge")})`
                  : sprint.name,
              selected: task.sprintId === sprint.id,
            })),
          ]}
          onSelect={(value) => void changeSprint(value || null)}
        />
      </PopoverContent>
    </Popover>
  );
}
