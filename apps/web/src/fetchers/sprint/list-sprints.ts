import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function listSprints(projectId: string) {
  const response = await client.sprint[":projectId"].$get({
    param: { projectId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listSprints;
