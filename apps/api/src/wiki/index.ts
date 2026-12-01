import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import {
  getAuthorName,
  workspaceAccessFromComment,
  workspaceAccessFromPage,
  workspaceAccessFromRevision,
} from "./access";
import createComment from "./controllers/create-comment";
import createPage from "./controllers/create-page";
import createShare from "./controllers/create-share";
import deleteComment from "./controllers/delete-comment";
import deletePage from "./controllers/delete-page";
import exportPageMarkdown from "./controllers/export-page-markdown";
import getGraph from "./controllers/get-graph";
import getPage from "./controllers/get-page";
import getRevision from "./controllers/get-revision";
import importCsv from "./controllers/import-csv";
import importMarkdown from "./controllers/import-markdown";
import listBacklinks from "./controllers/list-backlinks";
import listComments from "./controllers/list-comments";
import listFavorites from "./controllers/list-favorites";
import listNotes from "./controllers/list-notes";
import listPages from "./controllers/list-pages";
import listRevisions from "./controllers/list-revisions";
import movePage from "./controllers/move-page";
import restorePage from "./controllers/restore-page";
import restoreRevision from "./controllers/restore-revision";
import revokeShare from "./controllers/revoke-share";
import searchPages from "./controllers/search-pages";
import trashPage from "./controllers/trash-page";
import updateCollection from "./controllers/update-collection";
import updateComment from "./controllers/update-comment";
import updatePageContent from "./controllers/update-page-content";
import updatePageMeta from "./controllers/update-page-meta";
import { addFavorite, removeFavorite } from "./controllers/toggle-favorite";
import createNote from "./controllers/create-note";
import {
  wikiBacklinkListSchema,
  wikiCommentListSchema,
  wikiCommentSchema,
  wikiExportSchema,
  wikiFavoriteListSchema,
  wikiFavoriteSchema,
  wikiGraphSchema,
  wikiNoteListSchema,
  wikiNoteSchema,
  wikiPageMetaListSchema,
  wikiPageMetaSchema,
  wikiPageSchema,
  wikiRevisionListSchema,
  wikiRevisionSchema,
  wikiSearchResultListSchema,
  wikiShareCreatedSchema,
  wikiShareSchema,
} from "./response";
import {
  commentIdParam,
  createCommentBody,
  createNoteBody,
  createPageBody,
  importCsvBody,
  importMarkdownBody,
  movePageBody,
  pageIdParam,
  pageRevisionParam,
  projectScopeQuery,
  revisionIdParam,
  updateCollectionBody,
  updateCommentBody,
  updatePageContentBody,
  updatePageMetaBody,
  workspaceIdParam,
} from "./schema";

const wikiRead = requireWorkspacePermission({ wiki: ["read"] });
const wikiCreate = requireWorkspacePermission({ wiki: ["create"] });
const wikiUpdate = requireWorkspacePermission({ wiki: ["update"] });
const wikiDelete = requireWorkspacePermission({ wiki: ["delete"] });

const listWorkspacePagesRoute = createRoute({
  method: "get",
  operationId: "listWikiPages",
  path: "/workspace/{workspaceId}",
  tags: ["Wiki"],
  summary: "List wiki pages",
  middleware: [workspaceAccess.fromParam(), wikiRead] as const,
  request: { params: workspaceIdParam, query: projectScopeQuery },
  responses: {
    200: jsonResponse("Wiki pages in the workspace", wikiPageMetaListSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Workspace not found"),
  },
});

const searchWikiPagesRoute = createRoute({
  method: "get",
  operationId: "searchWikiPages",
  path: "/workspace/{workspaceId}/search",
  tags: ["Wiki"],
  summary: "Search wiki pages",
  middleware: [workspaceAccess.fromParam(), wikiRead] as const,
  request: {
    params: workspaceIdParam,
    query: z.object({
      q: z.string().min(1),
      projectId: z.string().optional(),
    }),
  },
  responses: {
    200: jsonResponse("Search results", wikiSearchResultListSchema),
    403: errorResponse("Missing wiki:read permission"),
  },
});

const listFavoritesRoute = createRoute({
  method: "get",
  operationId: "listWikiFavorites",
  path: "/workspace/{workspaceId}/favorites",
  tags: ["Wiki"],
  summary: "List favorite wiki pages",
  middleware: [workspaceAccess.fromParam(), wikiRead] as const,
  request: { params: workspaceIdParam, query: projectScopeQuery },
  responses: {
    200: jsonResponse("Favorite pages", wikiFavoriteListSchema),
    403: errorResponse("Missing wiki:read permission"),
  },
});

const getGraphRoute = createRoute({
  method: "get",
  operationId: "getWikiGraph",
  path: "/workspace/{workspaceId}/graph",
  tags: ["Wiki"],
  summary: "Get wiki link graph",
  middleware: [workspaceAccess.fromParam(), wikiRead] as const,
  request: { params: workspaceIdParam, query: projectScopeQuery },
  responses: {
    200: jsonResponse("Wiki graph", wikiGraphSchema),
    403: errorResponse("Missing wiki:read permission"),
  },
});

const listTrashRoute = createRoute({
  method: "get",
  operationId: "listWikiTrash",
  path: "/workspace/{workspaceId}/trash",
  tags: ["Wiki"],
  summary: "List trashed wiki pages",
  middleware: [workspaceAccess.fromParam(), wikiRead] as const,
  request: { params: workspaceIdParam, query: projectScopeQuery },
  responses: {
    200: jsonResponse("Trashed wiki pages", wikiPageMetaListSchema),
    403: errorResponse("Missing wiki:read permission"),
  },
});

const createPageRoute = createRoute({
  method: "post",
  operationId: "createWikiPage",
  path: "/",
  tags: ["Wiki"],
  summary: "Create wiki page",
  middleware: [workspaceAccess.fromBody(), wikiCreate] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createPageBody } },
    },
  },
  responses: {
    200: jsonResponse("Created page", wikiPageSchema),
    403: errorResponse("Missing wiki:create permission"),
    404: errorResponse("Parent page not found"),
  },
});

const getPageRoute = createRoute({
  method: "get",
  operationId: "getWikiPage",
  path: "/{id}",
  tags: ["Wiki"],
  summary: "Get wiki page",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Wiki page", wikiPageSchema),
    403: errorResponse("Private page or missing permission"),
    404: errorResponse("Page not found"),
  },
});

const patchPageMetaRoute = createRoute({
  method: "patch",
  operationId: "updateWikiPageMeta",
  path: "/{id}",
  tags: ["Wiki"],
  summary: "Update wiki page metadata",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: {
    params: pageIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updatePageMetaBody } },
    },
  },
  responses: {
    200: jsonResponse("Updated page", wikiPageSchema),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const updateContentRoute = createRoute({
  method: "put",
  operationId: "updateWikiPageContent",
  path: "/{id}/content",
  tags: ["Wiki"],
  summary: "Update wiki page content",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: {
    params: pageIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updatePageContentBody } },
    },
  },
  responses: {
    200: jsonResponse("Updated content", wikiPageSchema),
    409: errorResponse("Document generation mismatch"),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const movePageRoute = createRoute({
  method: "post",
  operationId: "moveWikiPage",
  path: "/{id}/move",
  tags: ["Wiki"],
  summary: "Move wiki page",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: {
    params: pageIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: movePageBody } },
    },
  },
  responses: {
    200: jsonResponse("Moved page", wikiPageMetaSchema),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page or parent not found"),
  },
});

const trashPageRoute = createRoute({
  method: "post",
  operationId: "trashWikiPage",
  path: "/{id}/trash",
  tags: ["Wiki"],
  summary: "Trash wiki page",
  middleware: [workspaceAccessFromPage(), wikiDelete] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Trashed page", wikiPageMetaSchema),
    403: errorResponse("Missing wiki:delete permission"),
    404: errorResponse("Page not found"),
  },
});

const restorePageRoute = createRoute({
  method: "post",
  operationId: "restoreWikiPage",
  path: "/{id}/restore",
  tags: ["Wiki"],
  summary: "Restore wiki page",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Restored page", wikiPageMetaSchema),
    400: errorResponse("Page is not in trash"),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const deletePageRoute = createRoute({
  method: "delete",
  operationId: "deleteWikiPage",
  path: "/{id}",
  tags: ["Wiki"],
  summary: "Delete wiki page permanently",
  middleware: [workspaceAccessFromPage(), wikiDelete] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Deleted page", wikiPageMetaSchema),
    403: errorResponse("Missing wiki:delete permission"),
    404: errorResponse("Page not found"),
  },
});

const updateCollectionRoute = createRoute({
  method: "put",
  operationId: "updateWikiCollection",
  path: "/{id}/collection",
  tags: ["Wiki"],
  summary: "Update wiki collection",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: {
    params: pageIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateCollectionBody } },
    },
  },
  responses: {
    200: jsonResponse("Updated collection", wikiPageSchema),
    400: errorResponse("Page is not a collection"),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const listCommentsRoute = createRoute({
  method: "get",
  operationId: "listWikiComments",
  path: "/{id}/comments",
  tags: ["Wiki"],
  summary: "List wiki comments",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Comments", wikiCommentListSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const createCommentRoute = createRoute({
  method: "post",
  operationId: "createWikiComment",
  path: "/{id}/comments",
  tags: ["Wiki"],
  summary: "Create wiki comment",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: {
    params: pageIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createCommentBody } },
    },
  },
  responses: {
    200: jsonResponse("Created comment", wikiCommentSchema),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const updateCommentRoute = createRoute({
  method: "patch",
  operationId: "updateWikiComment",
  path: "/comments/{commentId}",
  tags: ["Wiki"],
  summary: "Update or resolve wiki comment",
  middleware: [workspaceAccessFromComment(), wikiUpdate] as const,
  request: {
    params: commentIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateCommentBody } },
    },
  },
  responses: {
    200: jsonResponse("Updated comment", wikiCommentSchema),
    403: errorResponse("Not the author or missing permission"),
    404: errorResponse("Comment not found"),
  },
});

const deleteCommentRoute = createRoute({
  method: "delete",
  operationId: "deleteWikiComment",
  path: "/comments/{commentId}",
  tags: ["Wiki"],
  summary: "Delete wiki comment",
  middleware: [workspaceAccessFromComment(), wikiUpdate] as const,
  request: { params: commentIdParam },
  responses: {
    200: jsonResponse("Deleted comment", wikiCommentSchema),
    403: errorResponse("Not the author or missing permission"),
    404: errorResponse("Comment not found"),
  },
});

const listNotesRoute = createRoute({
  method: "get",
  operationId: "listWikiNotes",
  path: "/{id}/notes",
  tags: ["Wiki"],
  summary: "List wiki notes",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Notes", wikiNoteListSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const createNoteRoute = createRoute({
  method: "post",
  operationId: "createWikiNote",
  path: "/{id}/notes",
  tags: ["Wiki"],
  summary: "Create wiki note",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: {
    params: pageIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createNoteBody } },
    },
  },
  responses: {
    200: jsonResponse("Created note", wikiNoteSchema),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const listRevisionsRoute = createRoute({
  method: "get",
  operationId: "listWikiRevisions",
  path: "/{id}/revisions",
  tags: ["Wiki"],
  summary: "List wiki revisions",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Revisions", wikiRevisionListSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const getRevisionRoute = createRoute({
  method: "get",
  operationId: "getWikiRevision",
  path: "/revisions/{revisionId}",
  tags: ["Wiki"],
  summary: "Get wiki revision",
  middleware: [workspaceAccessFromRevision(), wikiRead] as const,
  request: { params: revisionIdParam },
  responses: {
    200: jsonResponse("Revision", wikiRevisionSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Revision not found"),
  },
});

const restoreRevisionRoute = createRoute({
  method: "post",
  operationId: "restoreWikiRevision",
  path: "/{id}/revisions/{revisionId}/restore",
  tags: ["Wiki"],
  summary: "Restore wiki revision",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: { params: pageRevisionParam },
  responses: {
    200: jsonResponse("Restored page content", wikiPageSchema),
    409: errorResponse("Document generation mismatch"),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page or revision not found"),
  },
});

const addFavoriteRoute = createRoute({
  method: "post",
  operationId: "addWikiFavorite",
  path: "/{id}/favorite",
  tags: ["Wiki"],
  summary: "Favorite wiki page",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Favorite", wikiFavoriteSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const removeFavoriteRoute = createRoute({
  method: "delete",
  operationId: "removeWikiFavorite",
  path: "/{id}/favorite",
  tags: ["Wiki"],
  summary: "Remove wiki favorite",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Removed favorite", wikiFavoriteSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const backlinksRoute = createRoute({
  method: "get",
  operationId: "listWikiBacklinks",
  path: "/{id}/backlinks",
  tags: ["Wiki"],
  summary: "List wiki backlinks",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Backlinks", wikiBacklinkListSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const createShareRoute = createRoute({
  method: "post",
  operationId: "createWikiShare",
  path: "/{id}/share",
  tags: ["Wiki"],
  summary: "Create wiki share link",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Share created", wikiShareCreatedSchema),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const revokeShareRoute = createRoute({
  method: "delete",
  operationId: "revokeWikiShare",
  path: "/{id}/share",
  tags: ["Wiki"],
  summary: "Revoke wiki share links",
  middleware: [workspaceAccessFromPage(), wikiUpdate] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Revoked shares", z.array(wikiShareSchema)),
    403: errorResponse("Missing wiki:update permission"),
    404: errorResponse("Page not found"),
  },
});

const exportPageRoute = createRoute({
  method: "get",
  operationId: "exportWikiPageMarkdown",
  path: "/{id}/export",
  tags: ["Wiki"],
  summary: "Export wiki page as markdown",
  middleware: [workspaceAccessFromPage(), wikiRead] as const,
  request: { params: pageIdParam },
  responses: {
    200: jsonResponse("Markdown export", wikiExportSchema),
    403: errorResponse("Missing wiki:read permission"),
    404: errorResponse("Page not found"),
  },
});

const importMarkdownRoute = createRoute({
  method: "post",
  operationId: "importWikiMarkdown",
  path: "/workspace/{workspaceId}/import/markdown",
  tags: ["Wiki"],
  summary: "Import markdown as wiki page",
  middleware: [workspaceAccess.fromParam(), wikiCreate] as const,
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: importMarkdownBody } },
    },
  },
  responses: {
    200: jsonResponse("Imported page", wikiPageSchema),
    403: errorResponse("Missing wiki:create permission"),
  },
});

const importCsvRoute = createRoute({
  method: "post",
  operationId: "importWikiCsv",
  path: "/workspace/{workspaceId}/import/csv",
  tags: ["Wiki"],
  summary: "Import CSV rows into a collection",
  middleware: [workspaceAccess.fromParam(), wikiCreate] as const,
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: importCsvBody } },
    },
  },
  responses: {
    200: jsonResponse("Imported pages", wikiPageMetaListSchema),
    400: errorResponse("Parent must be a collection page"),
    403: errorResponse("Missing wiki:create permission"),
  },
});

const wiki = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listWorkspacePagesRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { projectId } = c.req.valid("query");
    return c.json(
      await listPages(workspaceId, c.get("userId"), {
        projectId: projectId || null,
      }),
      200,
    );
  })
  .openapi(searchWikiPagesRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { q, projectId } = c.req.valid("query");
    return c.json(
      await searchPages(workspaceId, q, c.get("userId"), projectId || null),
      200,
    );
  })
  .openapi(listFavoritesRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { projectId } = c.req.valid("query");
    return c.json(
      await listFavorites(workspaceId, c.get("userId"), projectId || null),
      200,
    );
  })
  .openapi(getGraphRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { projectId } = c.req.valid("query");
    return c.json(
      await getGraph(workspaceId, c.get("userId"), projectId || null),
      200,
    );
  })
  .openapi(listTrashRoute, async (c) => {
    const { workspaceId } = c.req.valid("param");
    const { projectId } = c.req.valid("query");
    return c.json(
      await listPages(workspaceId, c.get("userId"), {
        trash: true,
        projectId: projectId || null,
      }),
      200,
    );
  })
  .openapi(createPageRoute, async (c) => {
    const body = c.req.valid("json");
    return c.json(await createPage(body, c.get("userId")), 200);
  })
  .openapi(getPageRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await getPage(id, c.get("userId")), 200);
  })
  .openapi(patchPageMetaRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(
      await updatePageMeta(id, c.req.valid("json"), c.get("userId")),
      200,
    );
  })
  .openapi(updateContentRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { content, expectedDocGen } = c.req.valid("json");
    return c.json(
      await updatePageContent(
        id,
        content,
        expectedDocGen,
        c.get("userId"),
        getAuthorName(c),
      ),
      200,
    );
  })
  .openapi(movePageRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { parentId, position } = c.req.valid("json");
    return c.json(await movePage(id, parentId, position, c.get("userId")), 200);
  })
  .openapi(trashPageRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await trashPage(id, c.get("userId")), 200);
  })
  .openapi(restorePageRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await restorePage(id, c.get("userId")), 200);
  })
  .openapi(deletePageRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await deletePage(id, c.get("userId")), 200);
  })
  .openapi(updateCollectionRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(
      await updateCollection(id, c.req.valid("json"), c.get("userId")),
      200,
    );
  })
  .openapi(listCommentsRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await listComments(id, c.get("userId")), 200);
  })
  .openapi(createCommentRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(
      await createComment(
        id,
        c.req.valid("json"),
        c.get("userId"),
        getAuthorName(c),
      ),
      200,
    );
  })
  .openapi(updateCommentRoute, async (c) => {
    const { commentId } = c.req.valid("param");
    return c.json(
      await updateComment(commentId, c.req.valid("json"), c.get("userId")),
      200,
    );
  })
  .openapi(deleteCommentRoute, async (c) => {
    const { commentId } = c.req.valid("param");
    return c.json(await deleteComment(commentId, c.get("userId")), 200);
  })
  .openapi(listNotesRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await listNotes(id, c.get("userId")), 200);
  })
  .openapi(createNoteRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(
      await createNote(
        id,
        c.req.valid("json"),
        c.get("userId"),
        getAuthorName(c),
      ),
      200,
    );
  })
  .openapi(listRevisionsRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await listRevisions(id, c.get("userId")), 200);
  })
  .openapi(getRevisionRoute, async (c) => {
    const { revisionId } = c.req.valid("param");
    return c.json(await getRevision(revisionId, c.get("userId")), 200);
  })
  .openapi(restoreRevisionRoute, async (c) => {
    const { id, revisionId } = c.req.valid("param");
    return c.json(
      await restoreRevision(id, revisionId, c.get("userId"), getAuthorName(c)),
      200,
    );
  })
  .openapi(addFavoriteRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await addFavorite(id, c.get("userId")), 200);
  })
  .openapi(removeFavoriteRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await removeFavorite(id, c.get("userId")), 200);
  })
  .openapi(backlinksRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await listBacklinks(id, c.get("userId")), 200);
  })
  .openapi(createShareRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await createShare(id, c.get("userId")), 200);
  })
  .openapi(revokeShareRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await revokeShare(id, c.get("userId")), 200);
  })
  .openapi(exportPageRoute, async (c) => {
    const { id } = c.req.valid("param");
    return c.json(await exportPageMarkdown(id, c.get("userId")), 200);
  })
  .openapi(importMarkdownRoute, async (c) => {
    const body = c.req.valid("json");
    return c.json(
      await importMarkdown(body, c.get("userId"), getAuthorName(c)),
      200,
    );
  })
  .openapi(importCsvRoute, async (c) => {
    const body = c.req.valid("json");
    return c.json(await importCsv(body, c.get("userId")), 200);
  });

export default wiki;
