export type WikiPageType = "doc" | "collection";
export type WikiVisibility = "workspace" | "private";

export type PropDef = {
  id: string;
  name?: string;
  type?: string;
  relation?: { propId?: string; pageId?: string };
  formula?: string;
  rollup?: {
    propId: string;
    fn: "count" | "sum" | "avg" | "min" | "max";
  };
};

export type ViewDef = {
  id: string;
  name?: string;
  type?: "table" | "board" | string;
  groupBy?: string;
};

export type WikiPageMeta = {
  id: string;
  workspaceId: string;
  projectId: string | null;
  parentId: string | null;
  title: string;
  icon: string;
  cover: string;
  type: WikiPageType;
  visibility: WikiVisibility;
  ownerId: string;
  position: number;
  props: Record<string, unknown>;
  tags: string[];
  description: string;
  docGen: number;
  isTemplate: boolean;
  snippet: string;
  trashedAt: string | null;
  trashedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WikiCollection = {
  pageId: string;
  schema: PropDef[] | unknown[];
  views: ViewDef[] | unknown[];
  createdAt: string;
  updatedAt: string;
};

export type WikiPage = WikiPageMeta & {
  content: Record<string, unknown>;
  collection?: WikiCollection | null;
};

export type WikiComment = {
  id: string;
  pageId: string;
  blockId: string;
  authorId: string | null;
  authorName: string;
  body: string;
  anchor: Record<string, unknown> | null;
  resolvedAt: string | null;
  createdAt: string;
};

export type WikiNote = {
  id: string;
  pageId: string;
  authorId: string | null;
  authorName: string;
  agent: string;
  label: string;
  body: string;
  createdAt: string;
};

export type WikiRevision = {
  id: string;
  pageId: string;
  authorId: string | null;
  authorName: string;
  title: string;
  content: Record<string, unknown>;
  createdAt: string;
};

export type WikiSearchResult = {
  id: string;
  title: string;
  snippet: string;
  type: WikiPageType;
  parentId: string | null;
  rank?: number;
};

export type WikiFavoritePage = WikiPageMeta & {
  favoritePosition: number;
};

export type WikiShareCreated = {
  id: string;
  pageId: string;
  createdBy: string | null;
  createdAt: string;
  token: string;
};

export type WikiGraph = {
  nodes: WikiPageMeta[];
  edges: { sourceId: string; targetId: string }[];
};

export type WikiExport = {
  markdown: string;
};
