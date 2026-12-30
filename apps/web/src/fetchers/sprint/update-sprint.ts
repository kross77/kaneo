import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";

export type UpdateSprintRequest = InferRequestType<
  (typeof client)["sprint"][":id"]["$patch"]
>["json"] & { id: string };

async function updateSprint({ id, ...json }: UpdateSprintRequest) {
  const response = await client.sprint[":id"].$patch({
    param: { id },
    json,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateSprint;
