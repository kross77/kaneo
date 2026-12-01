import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export default async function restoreRevision(
  pageId: string,
  revisionId: string,
): Promise<WikiPage> {
  const response = await client.wiki[":id"].revisions[
    ":revisionId"
  ].restore.$post({
    param: { id: pageId, revisionId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
