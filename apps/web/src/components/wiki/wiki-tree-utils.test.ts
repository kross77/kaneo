import { describe, expect, it } from "vite-plus/test";
import {
  canDropWikiPage,
  resolveWikiDrop,
  resolveWikiDropZone,
} from "./wiki-tree-utils";
import type { WikiPageMeta } from "@/types/wiki";

function page(
  partial: Pick<WikiPageMeta, "id" | "parentId" | "position" | "title">,
): WikiPageMeta {
  return {
    workspaceId: "ws",
    projectId: null,
    icon: "",
    cover: "",
    type: "doc",
    visibility: "workspace",
    ownerId: "user",
    props: {},
    tags: [],
    description: "",
    docGen: 1,
    isTemplate: false,
    snippet: "",
    trashedAt: null,
    trashedBy: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

const pages = [
  page({ id: "a", parentId: null, position: 0, title: "A" }),
  page({ id: "b", parentId: null, position: 1, title: "B" }),
  page({ id: "c", parentId: null, position: 2, title: "C" }),
  page({ id: "b1", parentId: "b", position: 0, title: "B1" }),
];

describe("wiki tree drop helpers", () => {
  it("resolves before/after/inside zones from pointer Y", () => {
    expect(resolveWikiDropZone(10, 0, 100)).toBe("before");
    expect(resolveWikiDropZone(50, 0, 100)).toBe("inside");
    expect(resolveWikiDropZone(80, 0, 100)).toBe("after");
  });

  it("blocks dropping a page onto itself or its descendant", () => {
    expect(canDropWikiPage(pages, "b", "b")).toBe(false);
    expect(canDropWikiPage(pages, "b", "b1")).toBe(false);
    expect(canDropWikiPage(pages, "b1", "b")).toBe(true);
  });

  it("resolves reorder and nest drops to integer insert indexes", () => {
    expect(resolveWikiDrop(pages, "c", "a", "before")).toEqual({
      parentId: null,
      position: 0,
    });
    expect(resolveWikiDrop(pages, "a", "b", "after")).toEqual({
      parentId: null,
      position: 1,
    });
    expect(resolveWikiDrop(pages, "c", "b", "inside")).toEqual({
      parentId: "b",
      position: 1,
    });
  });
});
