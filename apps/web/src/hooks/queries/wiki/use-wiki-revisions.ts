import { useQuery } from "@tanstack/react-query";
import listRevisions from "@/fetchers/wiki/list-revisions";

export default function useWikiRevisions(
  workspaceId: string,
  pageId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "page", pageId, "revisions"],
    queryFn: () => listRevisions(pageId!),
    enabled: Boolean(workspaceId && pageId) && enabled,
  });
}
