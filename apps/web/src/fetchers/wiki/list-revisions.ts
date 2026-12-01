import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiRevision } from "@/types/wiki";

export default async function listRevisions(
  pageId: string,
): Promise<WikiRevision[]> {
  const response = await client.wiki[":id"].revisions.$get({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
