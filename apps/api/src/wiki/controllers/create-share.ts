import { createHash, randomBytes } from "node:crypto";
import db from "../../database";
import { wikiShareTable } from "../../database/schema";
import { getReadablePage } from "../access";

async function createShare(pageId: string, userId: string) {
  const page = await getReadablePage(pageId, userId);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  const [share] = await db
    .insert(wikiShareTable)
    .values({
      pageId: page.id,
      tokenHash,
      createdBy: userId,
    })
    .returning();

  return { ...share!, token };
}

export default createShare;
