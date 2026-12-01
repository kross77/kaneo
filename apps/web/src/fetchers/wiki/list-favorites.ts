import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiFavoritePage } from "@/types/wiki";

export default async function listFavorites(
  workspaceId: string,
  projectId?: string | null,
): Promise<WikiFavoritePage[]> {
  const response = await client.wiki.workspace[":workspaceId"].favorites.$get({
    param: { workspaceId },
    query: projectId ? { projectId } : {},
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
