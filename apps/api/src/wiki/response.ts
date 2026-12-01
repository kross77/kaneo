import { responseTimestamp, z } from "../openapi";

const wikiPageType = z.enum(["doc", "collection"]);
const wikiVisibility = z.enum(["workspace", "private"]);

export const wikiPageMetaSchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    projectId: z.string().nullable(),
    parentId: z.string().nullable(),
    title: z.string(),
    icon: z.string(),
    cover: z.string(),
    type: wikiPageType,
    visibility: wikiVisibility,
    ownerId: z.string(),
    position: z.number(),
    props: z.record(z.string(), z.unknown()),
    tags: z.array(z.string()),
    description: z.string(),
    docGen: z.number(),
    isTemplate: z.boolean(),
    snippet: z.string(),
    trashedAt: responseTimestamp.nullable(),
    trashedBy: z.string().nullable(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("WikiPageMeta");

export const wikiPageMetaListSchema = z.array(wikiPageMetaSchema);

export const wikiCollectionSchema = z
  .object({
    pageId: z.string(),
    schema: z.array(z.unknown()),
    views: z.array(z.unknown()),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("WikiCollection");

export const wikiPageSchema = wikiPageMetaSchema
  .extend({
    content: z.record(z.string(), z.unknown()),
    collection: wikiCollectionSchema.nullable().optional(),
  })
  .openapi("WikiPage");

export const wikiCommentSchema = z
  .object({
    id: z.string(),
    pageId: z.string(),
    blockId: z.string(),
    authorId: z.string().nullable(),
    authorName: z.string(),
    body: z.string(),
    anchor: z.record(z.string(), z.unknown()).nullable(),
    resolvedAt: responseTimestamp.nullable(),
    createdAt: responseTimestamp,
  })
  .openapi("WikiComment");

export const wikiCommentListSchema = z.array(wikiCommentSchema);

export const wikiNoteSchema = z
  .object({
    id: z.string(),
    pageId: z.string(),
    authorId: z.string().nullable(),
    authorName: z.string(),
    agent: z.string(),
    label: z.string(),
    body: z.string(),
    createdAt: responseTimestamp,
  })
  .openapi("WikiNote");

export const wikiNoteListSchema = z.array(wikiNoteSchema);

export const wikiRevisionSchema = z
  .object({
    id: z.string(),
    pageId: z.string(),
    authorId: z.string().nullable(),
    authorName: z.string(),
    title: z.string(),
    content: z.record(z.string(), z.unknown()),
    createdAt: responseTimestamp,
  })
  .openapi("WikiRevision");

export const wikiRevisionListSchema = z.array(wikiRevisionSchema);

export const wikiFavoriteSchema = z
  .object({
    userId: z.string(),
    pageId: z.string(),
    position: z.number(),
  })
  .openapi("WikiFavorite");

export const wikiFavoritePageSchema = wikiPageMetaSchema
  .extend({ favoritePosition: z.number() })
  .openapi("WikiFavoritePage");

export const wikiFavoriteListSchema = z.array(wikiFavoritePageSchema);

export const wikiShareSchema = z
  .object({
    id: z.string(),
    pageId: z.string(),
    createdBy: z.string().nullable(),
    createdAt: responseTimestamp,
  })
  .openapi("WikiShare");

export const wikiShareCreatedSchema = wikiShareSchema
  .extend({ token: z.string() })
  .openapi("WikiShareCreated");

export const wikiSearchResultSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    snippet: z.string(),
    type: wikiPageType,
    parentId: z.string().nullable(),
    rank: z.number().optional(),
  })
  .openapi("WikiSearchResult");

export const wikiSearchResultListSchema = z.array(wikiSearchResultSchema);

export const wikiGraphEdgeSchema = z
  .object({
    sourceId: z.string(),
    targetId: z.string(),
  })
  .openapi("WikiGraphEdge");

export const wikiGraphSchema = z
  .object({
    nodes: wikiPageMetaListSchema,
    edges: z.array(wikiGraphEdgeSchema),
  })
  .openapi("WikiGraph");

export const wikiExportSchema = z
  .object({ markdown: z.string() })
  .openapi("WikiPageExport");

export const wikiBacklinkSchema = wikiPageMetaSchema.openapi("WikiBacklink");

export const wikiBacklinkListSchema = z.array(wikiBacklinkSchema);
