import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export type UpdateCollectionInput = InferRequestType<
  (typeof client)["wiki"][":id"]["collection"]["$put"]
>["json"];

export default async function updateCollection(
  pageId: string,
  input: UpdateCollectionInput,
): Promise<WikiPage> {
  const response = await client.wiki[":id"].collection.$put({
    param: { id: pageId },
    json: input,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
