import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export default async function updatePageContent(
  pageId: string,
  content: Record<string, unknown>,
  expectedDocGen: number,
): Promise<WikiPage> {
  const response = await client.wiki[":id"].content.$put({
    param: { id: pageId },
    json: { content, expectedDocGen },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
