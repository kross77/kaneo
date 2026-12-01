import { getReadablePage } from "../access";
import db from "../../database";
import { wikiCommentTable } from "../../database/schema";
import { publishEvent } from "../../events";

async function createComment(
  pageId: string,
  input: {
    body: string;
    blockId?: string;
    anchor?: Record<string, unknown>;
  },
  userId: string,
  authorName: string,
) {
  const page = await getReadablePage(pageId, userId);

  const [comment] = await db
    .insert(wikiCommentTable)
    .values({
      pageId,
      body: input.body,
      blockId: input.blockId ?? "",
      anchor: input.anchor ?? null,
      authorId: userId,
      authorName,
    })
    .returning();

  await publishEvent("wiki.comment_created", {
    workspaceId: page.workspaceId,
    pageId,
    commentId: comment!.id,
    userId,
  });

  return comment!;
}

export default createComment;
