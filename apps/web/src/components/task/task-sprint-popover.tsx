import { Timer } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionMenu } from "@/components/common/option-menu/option-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import useCreateSprint from "@/hooks/mutations/sprint/use-create-sprint";
import { useUpdateTask } from "@/hooks/mutations/task/use-update-task";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useGetSprintsByProject from "@/hooks/queries/sprint/use-get-sprints-by-project";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { formatSprintId } from "@/lib/format-sprint-id";
import { toast } from "@/lib/toast";
import type Task from "@/types/task";

const NO_SPRINT = ":none";
const CREATE_SPRINT = ":create";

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
  const [query, setQuery] = useState("");
  const { data: sprints = [] } = useGetSprintsByProject(task.projectId);
  const { data: workspace } = useActiveWorkspace();
  const { data: project } = useGetProject({
    id: task.projectId,
    workspaceId: workspace?.id ?? "",
  });
  const { mutateAsync: updateTask } = useUpdateTask();
  const { mutateAsync: createSprint } = useCreateSprint();
  const { canUpdateTasks, canUpdateProjects } = useWorkspacePermission();

  if (!canUpdateTasks()) return <>{children}</>;

  const name = query.trim();
  const canCreate =
    canUpdateProjects() &&
    Boolean(name) &&
    !sprints.some((sprint) => sprint.name.toLowerCase() === name.toLowerCase());

  const assignSprint = async (sprintId: string | null) => {
    setOpen(false);
    try {
      await updateTask({
        taskId: task.id,
        changes: { sprintId },
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:popover.sprint.updateError"),
      );
    }
  };

  const handleSelect = async (value: string) => {
    if (value === NO_SPRINT) {
      await assignSprint(null);
      return;
    }
    if (value === CREATE_SPRINT) {
      try {
        const created = await createSprint({
          projectId: task.projectId,
          name,
        });
        await assignSprint(created.id);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("tasks:popover.sprint.createError"),
        );
      }
      return;
    }
    await assignSprint(value);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        {open && (
          <OptionMenu
            label={t("tasks:sprint.label")}
            placeholder={t("tasks:popover.sprint.placeholder")}
            onQueryChange={setQuery}
            options={[
              {
                value: NO_SPRINT,
                label: t("tasks:sprint.none"),
                selected: !task.sprintId,
              },
              ...sprints.map((sprint) => {
                const id = formatSprintId(project?.slug, sprint.number);
                return {
                  value: sprint.id,
                  label: id ? `${id} ${sprint.name}` : sprint.name,
                  icon: <Timer />,
                  selected: task.sprintId === sprint.id,
                };
              }),
              ...(canCreate
                ? [
                    {
                      value: CREATE_SPRINT,
                      label: t("tasks:popover.sprint.create", { name }),
                      icon: <Timer />,
                    },
                  ]
                : []),
            ]}
            onSelect={handleSelect}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
