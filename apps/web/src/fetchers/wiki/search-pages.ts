import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiSearchResult } from "@/types/wiki";

export default async function searchPages(
  workspaceId: string,
  q: string,
  projectId?: string | null,
): Promise<WikiSearchResult[]> {
  const response = await client.wiki.workspace[":workspaceId"].search.$get({
    param: { workspaceId },
    query: projectId ? { q, projectId } : { q },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
