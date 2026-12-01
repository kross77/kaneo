import { useQuery } from "@tanstack/react-query";
import searchPages from "@/fetchers/wiki/search-pages";

export default function useWikiSearch(
  workspaceId: string,
  q: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "search", q],
    queryFn: () => searchPages(workspaceId, q),
    enabled: Boolean(workspaceId && q.trim().length > 0) && enabled,
  });
}
