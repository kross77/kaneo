import { useMutation, useQueryClient } from "@tanstack/react-query";
import completeSprint from "@/fetchers/sprint/complete-sprint";

export function useCompleteSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      destination,
      destinationSprintId,
    }: {
      id: string;
      projectId: string;
      destination?: "backlog";
      destinationSprintId?: string;
    }) => completeSprint(id, { destination, destinationSprintId }),
    onSuccess: async (sprint) => {
      await queryClient.invalidateQueries({
        queryKey: ["tasks", sprint.projectId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["sprints", sprint.projectId],
      });
    },
  });
}
