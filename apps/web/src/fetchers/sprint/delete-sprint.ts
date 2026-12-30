import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function deleteSprint({ id }: { id: string }) {
  const response = await client.sprint[":id"].$delete({
    param: { id },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default deleteSprint;
