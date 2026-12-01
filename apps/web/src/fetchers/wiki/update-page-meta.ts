import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export type UpdatePageMetaInput = InferRequestType<
  (typeof client)["wiki"][":id"]["$patch"]
>["json"];

export default async function updatePageMeta(
  pageId: string,
  input: UpdatePageMetaInput,
): Promise<WikiPage> {
  const response = await client.wiki[":id"].$patch({
    param: { id: pageId },
    json: input,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
