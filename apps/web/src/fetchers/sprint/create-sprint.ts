import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function createSprint(
  projectId: string,
  data: { name: string; startDate: string; endDate: string },
) {
  const response = await client.sprint[":projectId"].$post({
    param: { projectId },
    json: data,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createSprint;
