import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiPageMeta } from "@/types/wiki";

export default async function listTrash(
  workspaceId: string,
  projectId?: string | null,
): Promise<WikiPageMeta[]> {
  const response = await client.wiki.workspace[":workspaceId"].trash.$get({
    param: { workspaceId },
    query: projectId ? { projectId } : {},
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
