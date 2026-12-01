import { z } from "../openapi";

export const workspaceIdParam = z.object({ workspaceId: z.string() });

export const pageIdParam = z.object({ id: z.string() });

export const commentIdParam = z.object({ commentId: z.string() });

export const revisionIdParam = z.object({ revisionId: z.string() });

export const pageRevisionParam = z.object({
  id: z.string(),
  revisionId: z.string(),
});

export const shareTokenParam = z.object({ token: z.string() });

export const workspaceSearchQuery = z.object({
  workspaceId: z.string(),
  q: z.string().min(1),
});

export const projectScopeQuery = z.object({
  projectId: z.string().optional(),
});

export const createPageBody = z.object({
  workspaceId: z.string(),
  projectId: z.string().optional(),
  parentId: z.string().optional(),
  title: z.string().optional(),
  type: z.enum(["doc", "collection"]).optional(),
  visibility: z.enum(["workspace", "private"]).optional(),
});

export const updatePageMetaBody = z.object({
  title: z.string().optional(),
  icon: z.string().optional(),
  cover: z.string().optional(),
  visibility: z.enum(["workspace", "private"]).optional(),
  tags: z.array(z.string()).optional(),
  description: z.string().optional(),
  props: z.record(z.string(), z.unknown()).optional(),
});

export const updatePageContentBody = z.object({
  content: z.record(z.string(), z.unknown()),
  expectedDocGen: z.number().int(),
});

export const movePageBody = z.object({
  parentId: z.string().nullable(),
  position: z.number().int(),
});

export const updateCollectionBody = z.object({
  schema: z.array(z.unknown()).optional(),
  views: z.array(z.unknown()).optional(),
});

export const createCommentBody = z.object({
  body: z.string().min(1),
  blockId: z.string().optional(),
  anchor: z.record(z.string(), z.unknown()).optional(),
});

export const updateCommentBody = z.object({
  body: z.string().min(1).optional(),
  resolved: z.boolean().optional(),
});

export const createNoteBody = z.object({
  body: z.string().min(1),
  agent: z.string().optional(),
  label: z.string().optional(),
});

export const importMarkdownBody = z.object({
  workspaceId: z.string(),
  projectId: z.string().optional(),
  parentId: z.string().optional(),
  title: z.string().min(1),
  markdown: z.string(),
});

export const importCsvBody = z.object({
  workspaceId: z.string(),
  parentId: z.string(),
  rows: z.array(
    z.object({
      title: z.string().min(1),
      props: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
});
