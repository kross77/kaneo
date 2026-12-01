import { eq } from "drizzle-orm";
import db from "../../database";
import { wikiCollectionTable } from "../../database/schema";
import { getReadablePage, toPageFull } from "../access";
import { applyDerivedProps } from "../derived";

async function getPage(pageId: string, userId: string) {
  const page = await getReadablePage(pageId, userId);
  let collection = null;

  if (page.type === "collection") {
    collection =
      (await db.query.wikiCollectionTable.findFirst({
        where: eq(wikiCollectionTable.pageId, page.id),
      })) ?? null;

    if (collection?.schema) {
      const derived = await applyDerivedProps(
        [{ id: page.id, props: { ...page.props } }],
        collection.schema as unknown[],
      );
      page.props = derived[0]?.props ?? page.props;
    }
  }

  return toPageFull(page, collection);
}

export default getPage;
