import { useQuery } from "@tanstack/react-query";
import getPage from "@/fetchers/wiki/get-page";

export default function useWikiPage(
  workspaceId: string,
  pageId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "page", pageId],
    queryFn: () => getPage(pageId!),
    enabled: Boolean(workspaceId && pageId) && enabled,
  });
}
