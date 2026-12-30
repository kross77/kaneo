import { useQuery } from "@tanstack/react-query";
import getSprintsByProject from "@/fetchers/sprint/get-sprints-by-project";

function useGetSprintsByProject(projectId: string) {
  return useQuery({
    queryKey: ["sprints", projectId],
    queryFn: () => getSprintsByProject({ projectId }),
    enabled: !!projectId,
  });
}

export default useGetSprintsByProject;
