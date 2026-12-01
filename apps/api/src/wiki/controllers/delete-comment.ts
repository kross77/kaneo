import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiCommentTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function deleteComment(commentId: string, userId: string) {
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

  const [deleted] = await db
    .delete(wikiCommentTable)
    .where(eq(wikiCommentTable.id, commentId))
    .returning();

  return deleted!;
}

export default deleteComment;
