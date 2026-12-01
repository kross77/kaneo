import { useMutation, useQueryClient } from "@tanstack/react-query";
import createSprint from "@/fetchers/sprint/create-sprint";

export function useCreateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      data,
    }: {
      projectId: string;
      data: { name: string; startDate: string; endDate: string };
    }) => createSprint(projectId, data),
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
