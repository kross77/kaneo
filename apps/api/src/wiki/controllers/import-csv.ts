import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiPageTable } from "../../database/schema";
import createPage from "./create-page";
import { toPageMeta } from "../access";

async function importCsv(
  input: {
    workspaceId: string;
    parentId: string;
    rows: { title: string; props?: Record<string, unknown> }[];
  },
  userId: string,
) {
  const parent = await db.query.wikiPageTable.findFirst({
    where: and(
      eq(wikiPageTable.id, input.parentId),
      eq(wikiPageTable.workspaceId, input.workspaceId),
      isNull(wikiPageTable.trashedAt),
    ),
  });

  if (!parent || parent.type !== "collection") {
    throw new HTTPException(400, {
      message: "Parent must be a collection page",
    });
  }

  const created = [];
  for (const row of input.rows) {
    const page = await createPage(
      {
        workspaceId: input.workspaceId,
        parentId: input.parentId,
        title: row.title,
        type: "doc",
      },
      userId,
    );

    if (row.props && Object.keys(row.props).length > 0) {
      const [updated] = await db
        .update(wikiPageTable)
        .set({ props: row.props })
        .where(eq(wikiPageTable.id, page.id))
        .returning();
      created.push(toPageMeta(updated!));
    } else {
      const { content: _c, collection: _col, ...meta } = page;
      created.push(meta);
    }
  }

  return created;
}

export default importCsv;
