import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiGraph } from "@/types/wiki";

export default async function getGraph(
  workspaceId: string,
  projectId?: string | null,
): Promise<WikiGraph> {
  const response = await client.wiki.workspace[":workspaceId"].graph.$get({
    param: { workspaceId },
    query: projectId ? { projectId } : {},
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
