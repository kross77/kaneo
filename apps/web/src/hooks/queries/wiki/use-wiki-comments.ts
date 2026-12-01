import { useQuery } from "@tanstack/react-query";
import listComments from "@/fetchers/wiki/list-comments";

export default function useWikiComments(
  workspaceId: string,
  pageId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "page", pageId, "comments"],
    queryFn: () => listComments(pageId!),
    enabled: Boolean(workspaceId && pageId) && enabled,
  });
}
