import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function updateSprint(
  id: string,
  data: { name?: string; startDate?: string; endDate?: string },
) {
  const response = await client.sprint[":id"].$put({
    param: { id },
    json: data,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateSprint;
