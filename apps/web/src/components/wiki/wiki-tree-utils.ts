import type { WikiPageMeta } from "@/types/wiki";

export type WikiTreeNode = WikiPageMeta & {
  children: WikiTreeNode[];
};

export type WikiDropZone = "before" | "after" | "inside";

export type WikiDropTarget = {
  id: string;
  zone: WikiDropZone;
};

export type WikiDropResult = {
  parentId: string | null;
  position: number;
};

function sortByPosition(items: WikiPageMeta[]) {
  return [...items].sort(
    (a, b) => a.position - b.position || a.title.localeCompare(b.title),
  );
}

export function buildWikiTree(pages: WikiPageMeta[]): WikiTreeNode[] {
  const active = pages.filter((page) => !page.trashedAt);
  const byParent = new Map<string | null, WikiPageMeta[]>();

  for (const page of active) {
    const key = page.parentId;
    const list = byParent.get(key) ?? [];
    list.push(page);
    byParent.set(key, list);
  }

  function toNode(page: WikiPageMeta): WikiTreeNode {
    const children = sortByPosition(byParent.get(page.id) ?? []).map(toNode);
    return { ...page, children };
  }

  return sortByPosition(byParent.get(null) ?? []).map(toNode);
}

export function buildWikiChildrenMap(pages: WikiPageMeta[]) {
  const active = pages.filter((page) => !page.trashedAt);
  const visibleIds = new Set(active.map((page) => page.id));
  const childrenMap = new Map<string | null, WikiPageMeta[]>();
  const parentOf = new Map<string, string | null>();

  for (const page of active) {
    const parentId =
      page.parentId && visibleIds.has(page.parentId) ? page.parentId : null;
    parentOf.set(page.id, parentId);
    const list = childrenMap.get(parentId) ?? [];
    list.push(page);
    childrenMap.set(parentId, list);
  }

  for (const [key, list] of childrenMap) {
    childrenMap.set(key, sortByPosition(list));
  }

  return {
    childrenMap,
    parentOf,
    byId: new Map(active.map((page) => [page.id, page])),
  };
}

export function isWikiAncestor(
  pages: WikiPageMeta[],
  maybeAncestorId: string,
  pageId: string,
): boolean {
  const { parentOf } = buildWikiChildrenMap(pages);
  let currentId = parentOf.get(pageId) ?? null;
  let guard = 0;

  while (currentId && guard++ < 100) {
    if (currentId === maybeAncestorId) return true;
    currentId = parentOf.get(currentId) ?? null;
  }

  return false;
}

export function canDropWikiPage(
  pages: WikiPageMeta[],
  dragId: string,
  targetId: string,
): boolean {
  if (!dragId || dragId === targetId) return false;
  return !isWikiAncestor(pages, dragId, targetId);
}

export function resolveWikiDropZone(
  clientY: number,
  top: number,
  height: number,
): WikiDropZone {
  const y = clientY - top;
  if (y < height * 0.3) return "before";
  if (y > height * 0.7) return "after";
  return "inside";
}

/** Resolve a tree drop into an insert index under the destination parent. */
export function resolveWikiDrop(
  pages: WikiPageMeta[],
  dragId: string,
  targetId: string,
  zone: WikiDropZone,
): WikiDropResult | null {
  if (!canDropWikiPage(pages, dragId, targetId)) return null;

  const { childrenMap, parentOf, byId } = buildWikiChildrenMap(pages);
  const target = byId.get(targetId);
  if (!target) return null;

  if (zone === "inside") {
    const kids = (childrenMap.get(targetId) ?? []).filter(
      (page) => page.id !== dragId,
    );
    return { parentId: targetId, position: kids.length };
  }

  const parentId = parentOf.get(targetId) ?? null;
  const siblings = (childrenMap.get(parentId) ?? []).filter(
    (page) => page.id !== dragId,
  );
  const targetIndex = siblings.findIndex((page) => page.id === targetId);
  if (targetIndex < 0) return null;

  return {
    parentId,
    position: zone === "before" ? targetIndex : targetIndex + 1,
  };
}
