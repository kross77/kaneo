import { asc, eq } from "drizzle-orm";
import db from "../../database";
import { wikiNoteTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function listNotes(pageId: string, userId: string) {
  await getReadablePage(pageId, userId);

  return db
    .select()
    .from(wikiNoteTable)
    .where(eq(wikiNoteTable.pageId, pageId))
    .orderBy(asc(wikiNoteTable.createdAt));
}

export default listNotes;
