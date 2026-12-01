import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function revokeShare(pageId: string) {
  const response = await client.wiki[":id"].share.$delete({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
