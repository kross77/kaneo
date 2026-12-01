import { and, eq } from "drizzle-orm";
import db from "../../database";
import { wikiFavoriteTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function addFavorite(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  const existing = await db.query.wikiFavoriteTable.findFirst({
    where: and(
      eq(wikiFavoriteTable.userId, userId),
      eq(wikiFavoriteTable.pageId, pageId),
    ),
  });
  if (existing) return existing;

  const [favorite] = await db
    .insert(wikiFavoriteTable)
    .values({ userId, pageId, position: 0 })
    .returning();

  return favorite!;
}

async function removeFavorite(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  const [deleted] = await db
    .delete(wikiFavoriteTable)
    .where(
      and(
        eq(wikiFavoriteTable.userId, userId),
        eq(wikiFavoriteTable.pageId, pageId),
      ),
    )
    .returning();

  return deleted ?? { userId, pageId, position: 0 };
}

export { addFavorite, removeFavorite };
