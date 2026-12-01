import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiPageMeta } from "@/types/wiki";

export default async function restorePage(
  pageId: string,
): Promise<WikiPageMeta> {
  const response = await client.wiki[":id"].restore.$post({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
