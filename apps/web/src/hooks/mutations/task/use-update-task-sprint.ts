import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateMyWork } from "@/lib/invalidate-my-work";
import updateTaskSprint from "@/fetchers/task/update-task-sprint";

export function useUpdateTaskSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      taskId,
      sprintId,
    }: {
      taskId: string;
      projectId: string;
      sprintId: string | null;
    }) => updateTaskSprint(taskId, sprintId),
    onSuccess: (_data, variables) => {
      invalidateMyWork(queryClient);
      queryClient.invalidateQueries({
        queryKey: ["task", variables.taskId],
      });
      queryClient.invalidateQueries({
        queryKey: ["tasks", variables.projectId],
      });
    },
  });
}
