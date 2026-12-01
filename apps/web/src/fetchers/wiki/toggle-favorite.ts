import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function toggleFavorite(
  pageId: string,
  favorited: boolean,
) {
  const response = favorited
    ? await client.wiki[":id"].favorite.$delete({ param: { id: pageId } })
    : await client.wiki[":id"].favorite.$post({ param: { id: pageId } });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
