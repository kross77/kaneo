import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export default async function getPage(pageId: string): Promise<WikiPage> {
  const response = await client.wiki[":id"].$get({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
