import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateSprint from "@/fetchers/sprint/update-sprint";
import type { Sprint } from "@/types/sprint";

function useUpdateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateSprint,
    onSuccess: (updated: Sprint) => {
      queryClient.setQueryData(
        ["sprints", updated.projectId],
        (existing: Sprint[] | undefined) =>
          existing?.map((sprint) =>
            sprint.id === updated.id ? updated : sprint,
          ) ?? [updated],
      );
    },
  });
}

export default useUpdateSprint;
