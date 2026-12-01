import { useQuery } from "@tanstack/react-query";
import listBacklinks from "@/fetchers/wiki/list-backlinks";

export default function useWikiBacklinks(
  workspaceId: string,
  pageId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "page", pageId, "backlinks"],
    queryFn: () => listBacklinks(pageId!),
    enabled: Boolean(workspaceId && pageId) && enabled,
  });
}
