import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateSprint from "@/fetchers/sprint/update-sprint";

export function useUpdateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      projectId: string;
      data: { name?: string; startDate?: string; endDate?: string };
    }) => updateSprint(id, data),
    onSuccess: async (_sprint, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ["tasks", variables.projectId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["sprints", variables.projectId],
      });
    },
  });
}
