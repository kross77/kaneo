import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function startSprint(id: string) {
  const response = await client.sprint[":id"].start.$post({
    param: { id },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default startSprint;
