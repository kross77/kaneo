import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { WikiNote } from "@/types/wiki";

export default async function listNotes(pageId: string): Promise<WikiNote[]> {
  const response = await client.wiki[":id"].notes.$get({
    param: { id: pageId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
