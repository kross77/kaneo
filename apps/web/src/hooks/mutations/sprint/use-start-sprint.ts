import { useMutation, useQueryClient } from "@tanstack/react-query";
import startSprint from "@/fetchers/sprint/start-sprint";

export function useStartSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id }: { id: string; projectId: string }) => startSprint(id),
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
