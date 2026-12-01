import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiPageMeta } from "@/types/wiki";

export type MovePageInput = InferRequestType<
  (typeof client)["wiki"][":id"]["move"]["$post"]
>["json"];

export default async function movePage(
  pageId: string,
  input: MovePageInput,
): Promise<WikiPageMeta> {
  const response = await client.wiki[":id"].move.$post({
    param: { id: pageId },
    json: input,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
