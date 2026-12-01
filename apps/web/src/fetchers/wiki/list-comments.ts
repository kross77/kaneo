import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiComment } from "@/types/wiki";

export default async function listComments(
  pageId: string,
): Promise<WikiComment[]> {
  const response = await client.wiki[":id"].comments.$get({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
