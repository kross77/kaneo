import { eq, sql } from "drizzle-orm";
import db from "../database";
import { wikiPageLinkTable, wikiPageTable } from "../database/schema";

type TipTapNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
};

type BlockNoteInline = {
  type?: string;
  text?: string;
  props?: Record<string, unknown>;
  content?: BlockNoteInline[];
};

type BlockNoteBlock = {
  type?: string;
  props?: Record<string, unknown>;
  content?: BlockNoteInline[] | string;
  children?: BlockNoteBlock[];
};

function isBlockNoteDoc(
  content: Record<string, unknown>,
): content is { format: "blocknote"; blocks: BlockNoteBlock[] } {
  return content.format === "blocknote" && Array.isArray(content.blocks);
}

function collectText(nodes: TipTapNode[] | undefined, parts: string[]): void {
  if (!nodes) return;
  for (const node of nodes) {
    if (node.type === "text" && node.text) {
      parts.push(node.text);
    } else if (node.content) {
      collectText(node.content, parts);
    }
  }
}

function collectBlockNoteText(
  blocks: BlockNoteBlock[] | undefined,
  parts: string[],
): void {
  if (!blocks) return;
  for (const block of blocks) {
    if (Array.isArray(block.content)) {
      for (const inline of block.content) {
        if (inline.type === "text" && inline.text) {
          parts.push(inline.text);
        } else if (inline.type === "pageLink") {
          const label = inline.props?.label;
          if (typeof label === "string" && label) parts.push(label);
        } else if (Array.isArray(inline.content)) {
          for (const nested of inline.content) {
            if (nested.type === "text" && nested.text) parts.push(nested.text);
          }
        }
      }
    }
    if (block.children) collectBlockNoteText(block.children, parts);
  }
}

export function extractPlainText(content: Record<string, unknown>): string {
  const parts: string[] = [];
  if (isBlockNoteDoc(content)) {
    collectBlockNoteText(content.blocks, parts);
  } else {
    collectText((content as TipTapNode).content, parts);
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function collectPageLinkIds(
  nodes: TipTapNode[] | undefined,
  ids: Set<string>,
): void {
  if (!nodes) return;
  for (const node of nodes) {
    if (
      node.type === "kaneoPageLink" ||
      (node.attrs && typeof node.attrs.pageId === "string")
    ) {
      const pageId = node.attrs?.pageId;
      if (typeof pageId === "string" && pageId) {
        ids.add(pageId);
      }
    }
    if (node.content) {
      collectPageLinkIds(node.content, ids);
    }
  }
}

function collectBlockNotePageLinkIds(
  blocks: BlockNoteBlock[] | undefined,
  ids: Set<string>,
): void {
  if (!blocks) return;
  for (const block of blocks) {
    if (Array.isArray(block.content)) {
      for (const inline of block.content) {
        if (inline.type === "pageLink") {
          const pageId = inline.props?.pageId;
          if (typeof pageId === "string" && pageId) ids.add(pageId);
        }
      }
    }
    if (block.children) collectBlockNotePageLinkIds(block.children, ids);
  }
}

export function extractPageLinkIds(content: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  if (isBlockNoteDoc(content)) {
    collectBlockNotePageLinkIds(content.blocks, ids);
  } else {
    collectPageLinkIds((content as TipTapNode).content, ids);
  }
  return [...ids];
}

export function emptyDoc(): Record<string, unknown> {
  return { format: "blocknote", blocks: [] };
}

export async function updateSearchVector(pageId: string): Promise<void> {
  await db
    .update(wikiPageTable)
    .set({
      searchVector: sql`to_tsvector('english', coalesce(${wikiPageTable.title}, '') || ' ' || coalesce(${wikiPageTable.description}, '') || ' ' || coalesce(${wikiPageTable.snippet}, ''))`,
    })
    .where(eq(wikiPageTable.id, pageId));
}

export async function syncPageLinks(
  sourceId: string,
  targetIds: string[],
): Promise<void> {
  const uniqueTargets = [
    ...new Set(targetIds.filter((id) => id && id !== sourceId)),
  ];
  await db
    .delete(wikiPageLinkTable)
    .where(eq(wikiPageLinkTable.sourceId, sourceId));

  if (uniqueTargets.length === 0) return;

  await db
    .insert(wikiPageLinkTable)
    .values(uniqueTargets.map((targetId) => ({ sourceId, targetId })))
    .onConflictDoNothing();
}

function nodeToMarkdown(node: TipTapNode): string {
  const type = node.type ?? "";
  if (type === "text") {
    return node.text ?? "";
  }
  const inner = (node.content ?? [])
    .map((child) => nodeToMarkdown(child))
    .join("");

  switch (type) {
    case "heading": {
      const level = Number(node.attrs?.level ?? 1);
      const hashes = "#".repeat(Math.min(6, Math.max(1, level)));
      return `${hashes} ${inner.trim()}\n\n`;
    }
    case "paragraph":
      return inner.trim() ? `${inner.trim()}\n\n` : "";
    case "bulletList":
      return (
        (node.content ?? [])
          .map((item) => listItemToMarkdown(item, "- "))
          .join("") + "\n"
      );
    case "orderedList": {
      let index = 1;
      return (
        (node.content ?? [])
          .map((item) => listItemToMarkdown(item, `${index++}. `))
          .join("") + "\n"
      );
    }
    case "listItem":
      return listItemToMarkdown(node, "- ");
    case "hardBreak":
      return "\n";
    case "doc":
      return (node.content ?? [])
        .map((child) => nodeToMarkdown(child))
        .join("");
    default:
      return inner;
  }
}

function listItemToMarkdown(node: TipTapNode, prefix: string): string {
  const text = (node.content ?? [])
    .map((child) => nodeToMarkdown(child))
    .join("")
    .trim();
  return text ? `${prefix}${text}\n` : "";
}

function blockNoteToMarkdown(blocks: BlockNoteBlock[]): string {
  const lines: string[] = [];
  for (const block of blocks) {
    const text = Array.isArray(block.content)
      ? block.content
          .map((inline) => {
            if (inline.type === "text") return inline.text ?? "";
            if (inline.type === "pageLink") {
              return String(inline.props?.label ?? "");
            }
            return "";
          })
          .join("")
          .trim()
      : "";
    switch (block.type) {
      case "heading": {
        const level = Number(block.props?.level ?? 1);
        lines.push(`${"#".repeat(Math.min(6, Math.max(1, level)))} ${text}`);
        break;
      }
      case "bulletListItem":
        lines.push(`- ${text}`);
        break;
      case "numberedListItem":
        lines.push(`1. ${text}`);
        break;
      case "checkListItem":
        lines.push(`- [${block.props?.checked ? "x" : " "}] ${text}`);
        break;
      default:
        if (text) lines.push(text);
    }
    if (block.children?.length) {
      lines.push(blockNoteToMarkdown(block.children));
    }
  }
  return lines.filter(Boolean).join("\n\n");
}

export function contentToMarkdown(content: Record<string, unknown>): string {
  if (isBlockNoteDoc(content)) {
    return blockNoteToMarkdown(content.blocks).trim();
  }
  return nodeToMarkdown(content as TipTapNode).trim();
}

export function markdownToDoc(markdown: string): Record<string, unknown> {
  const lines = markdown.split(/\r?\n/);
  const content: TipTapNode[] = [];

  for (const line of lines) {
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      content.push({
        type: "heading",
        attrs: { level: heading[1]!.length },
        content: [{ type: "text", text: heading[2]! }],
      });
      continue;
    }
    if (!line.trim()) continue;
    content.push({
      type: "paragraph",
      content: [{ type: "text", text: line }],
    });
  }

  if (content.length === 0) {
    return emptyDoc();
  }

  return { type: "doc", content };
}
