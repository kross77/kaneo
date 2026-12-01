import { useQuery } from "@tanstack/react-query";
import listFavorites from "@/fetchers/wiki/list-favorites";

export default function useWikiFavorites(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "favorites"],
    queryFn: () => listFavorites(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}
