import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiCommentTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function updateComment(
  commentId: string,
  input: { body?: string; resolved?: boolean },
  userId: string,
) {
  const comment = await db.query.wikiCommentTable.findFirst({
    where: eq(wikiCommentTable.id, commentId),
  });
  if (!comment) {
    throw new HTTPException(404, { message: "Comment not found" });
  }

  await getReadablePage(comment.pageId, userId);

  if (comment.authorId && comment.authorId !== userId) {
    throw new HTTPException(403, { message: "Not the comment author" });
  }

  const patch: Partial<typeof wikiCommentTable.$inferInsert> = {};
  if (input.body !== undefined) patch.body = input.body;
  if (input.resolved !== undefined) {
    patch.resolvedAt = input.resolved ? new Date() : null;
  }

  if (Object.keys(patch).length === 0) {
    throw new HTTPException(400, { message: "Nothing to update" });
  }

  const [updated] = await db
    .update(wikiCommentTable)
    .set(patch)
    .where(eq(wikiCommentTable.id, commentId))
    .returning();

  return updated!;
}

export default updateComment;
