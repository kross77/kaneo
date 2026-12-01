import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiExport } from "@/types/wiki";

export default async function exportPage(pageId: string): Promise<WikiExport> {
  const response = await client.wiki[":id"].export.$get({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
