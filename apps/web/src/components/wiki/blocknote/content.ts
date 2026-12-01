import type { PartialBlock } from "@blocknote/core";

export type WikiBlockNoteDocument = {
  format: "blocknote";
  blocks: PartialBlock[];
};

export function isBlockNoteContent(
  content: Record<string, unknown> | null | undefined,
): content is WikiBlockNoteDocument {
  return (
    !!content && content.format === "blocknote" && Array.isArray(content.blocks)
  );
}

export function emptyBlockNoteDoc(): WikiBlockNoteDocument {
  return { format: "blocknote", blocks: [] };
}

export function asBlockNoteBlocks(
  content: Record<string, unknown> | null | undefined,
): PartialBlock[] | undefined {
  if (isBlockNoteContent(content)) {
    return content.blocks.length > 0 ? content.blocks : undefined;
  }
  // TipTap / unknown legacy docs: start empty rather than crash BlockNote.
  return undefined;
}

export function toBlockNoteDocument(
  blocks: PartialBlock[],
): WikiBlockNoteDocument {
  return { format: "blocknote", blocks };
}
