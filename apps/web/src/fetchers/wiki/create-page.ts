import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export type CreatePageInput = InferRequestType<
  (typeof client)["wiki"]["$post"]
>["json"];

export default async function createPage(
  input: CreatePageInput,
): Promise<WikiPage> {
  const response = await client.wiki.$post({ json: input });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
