import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiComment } from "@/types/wiki";

export type CreateCommentInput = InferRequestType<
  (typeof client)["wiki"][":id"]["comments"]["$post"]
>["json"];

export default async function createComment(
  pageId: string,
  input: CreateCommentInput,
): Promise<WikiComment> {
  const response = await client.wiki[":id"].comments.$post({
    param: { id: pageId },
    json: input,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
