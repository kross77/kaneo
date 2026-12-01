import { useQuery } from "@tanstack/react-query";
import listTrash from "@/fetchers/wiki/list-trash";

export default function useWikiTrash(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: ["wiki", workspaceId, "trash"],
    queryFn: () => listTrash(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}
