import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiNote } from "@/types/wiki";

export type CreateNoteInput = InferRequestType<
  (typeof client)["wiki"][":id"]["notes"]["$post"]
>["json"];

export default async function createNote(
  pageId: string,
  input: CreateNoteInput,
): Promise<WikiNote> {
  const response = await client.wiki[":id"].notes.$post({
    param: { id: pageId },
    json: input,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
