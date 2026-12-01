import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiPageMeta } from "@/types/wiki";

export type ImportCsvInput = InferRequestType<
  (typeof client)["wiki"]["workspace"][":workspaceId"]["import"]["csv"]["$post"]
>["json"];

export default async function importCsv(
  workspaceId: string,
  input: Omit<ImportCsvInput, "workspaceId">,
): Promise<WikiPageMeta[]> {
  const response = await client.wiki.workspace[":workspaceId"][
    "import"
  ].csv.$post({
    param: { workspaceId },
    json: { workspaceId, ...input },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
