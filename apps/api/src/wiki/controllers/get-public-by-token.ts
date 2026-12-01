import { createHash } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { wikiPageTable, wikiShareTable } from "../../database/schema";
import { toPageFull } from "../access";

async function getPublicByToken(token: string) {
  const tokenHash = createHash("sha256").update(token).digest("hex");

  const share = await db.query.wikiShareTable.findFirst({
    where: eq(wikiShareTable.tokenHash, tokenHash),
  });
  if (!share) {
    throw new HTTPException(404, { message: "Share link not found" });
  }

  const page = await db.query.wikiPageTable.findFirst({
    where: and(
      eq(wikiPageTable.id, share.pageId),
      isNull(wikiPageTable.trashedAt),
    ),
  });

  if (!page) {
    throw new HTTPException(404, { message: "Page not found" });
  }

  if (page.visibility === "private") {
    throw new HTTPException(404, { message: "Page not found" });
  }

  return toPageFull(page);
}

export default getPublicByToken;
