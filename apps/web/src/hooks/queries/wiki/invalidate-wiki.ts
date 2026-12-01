import type { QueryClient } from "@tanstack/react-query";

export function invalidateWikiQueries(
  queryClient: QueryClient,
  workspaceId: string,
  pageId?: string,
) {
  queryClient.invalidateQueries({ queryKey: ["wiki", workspaceId] });
  if (pageId) {
    queryClient.invalidateQueries({
      queryKey: ["wiki", workspaceId, "page", pageId],
    });
  }
}
