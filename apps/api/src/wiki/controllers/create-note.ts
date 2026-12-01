import db from "../../database";
import { wikiNoteTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function createNote(
  pageId: string,
  input: { body: string; agent?: string; label?: string },
  userId: string,
  authorName: string,
) {
  await getReadablePage(pageId, userId);

  const [note] = await db
    .insert(wikiNoteTable)
    .values({
      pageId,
      body: input.body,
      agent: input.agent ?? "",
      label: input.label ?? "",
      authorId: userId,
      authorName,
    })
    .returning();

  return note!;
}

export default createNote;
