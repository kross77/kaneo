import { useMutation, useQueryClient } from "@tanstack/react-query";
import deleteSprint from "@/fetchers/sprint/delete-sprint";
import type { Sprint } from "@/types/sprint";

function useDeleteSprint(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSprint,
    onSuccess: (_data, variables) => {
      queryClient.setQueryData(
        ["sprints", projectId],
        (existing: Sprint[] | undefined) =>
          existing?.filter((sprint) => sprint.id !== variables.id) ?? [],
      );
      void queryClient.invalidateQueries({
        queryKey: ["tasks", projectId],
      });
    },
  });
}

export default useDeleteSprint;
