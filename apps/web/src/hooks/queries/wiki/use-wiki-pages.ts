import { useQuery } from "@tanstack/react-query";
import listPages from "@/fetchers/wiki/list-pages";

export default function useWikiPages(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "pages"],
    queryFn: () => listPages(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}
