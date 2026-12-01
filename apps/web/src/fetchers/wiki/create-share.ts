import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiShareCreated } from "@/types/wiki";

export default async function createShare(
  pageId: string,
): Promise<WikiShareCreated> {
  const response = await client.wiki[":id"].share.$post({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
