import { client } from "@kaneo/libs";
import type { InferRequestType } from "hono/client";
import { HttpError } from "@/lib/http-error";
import type { WikiPage } from "@/types/wiki";

export type ImportMarkdownInput = InferRequestType<
  (typeof client)["wiki"]["workspace"][":workspaceId"]["import"]["markdown"]["$post"]
>["json"];

export default async function importMarkdown(
  workspaceId: string,
  input: Omit<ImportMarkdownInput, "workspaceId">,
): Promise<WikiPage> {
  const response = await client.wiki.workspace[":workspaceId"][
    "import"
  ].markdown.$post({
    param: { workspaceId },
    json: { workspaceId, ...input },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
