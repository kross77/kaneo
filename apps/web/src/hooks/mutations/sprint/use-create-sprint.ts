import { useMutation, useQueryClient } from "@tanstack/react-query";
import createSprint from "@/fetchers/sprint/create-sprint";
import type { Sprint } from "@/types/sprint";

function useCreateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createSprint,
    onSuccess: (created: Sprint) => {
      queryClient.setQueryData(
        ["sprints", created.projectId],
        (existing: Sprint[] | undefined) => {
          if (!existing) return [created];
          return [...existing, created];
        },
      );
    },
  });
}

export default useCreateSprint;
