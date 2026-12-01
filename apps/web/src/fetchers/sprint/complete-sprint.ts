import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function completeSprint(
  id: string,
  body: { destination?: "backlog"; destinationSprintId?: string } = {},
) {
  const response = await client.sprint[":id"].complete.$post({
    param: { id },
    json: body,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default completeSprint;
