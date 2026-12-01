import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import getPublicByToken from "./controllers/get-public-by-token";
import { wikiPageSchema } from "./response";
import { shareTokenParam } from "./schema";

export const publicWiki = apiRouter().openapi(
  createRoute({
    method: "get",
    path: "/{token}",
    operationId: "getWikiPublicPage",
    tags: ["Wiki"],
    summary: "Get publicly shared wiki page",
    description:
      "Read a workspace wiki page using a secret share token. No authentication required.",
    security: [],
    request: { params: shareTokenParam },
    responses: {
      200: jsonResponse("Shared wiki page", wikiPageSchema),
      404: errorResponse("Share link or page not found"),
    },
  }),
  async (c) => {
    const { token } = c.req.valid("param");
    return c.json(await getPublicByToken(token), 200);
  },
);
