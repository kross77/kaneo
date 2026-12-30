import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";

export type CreateSprintRequest = InferRequestType<
  (typeof client)["sprint"]["$post"]
>["json"];

async function createSprint(input: CreateSprintRequest) {
  const response = await client.sprint.$post({ json: input });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createSprint;
