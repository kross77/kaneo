import type { Editor } from "@tiptap/core";
import type {
  SlashCommand,
  SlashRange,
} from "@/components/editor/slash-commands";

export type WikiSlashGroup = "basic" | "lists" | "blocks" | "media";

export type WikiSlashCommand = SlashCommand & {
  group: WikiSlashGroup;
  hint?: string;
};

function insertBlock(
  editor: Editor,
  range: SlashRange,
  content: Record<string, unknown> | Record<string, unknown>[],
) {
  editor.chain().focus().deleteRange(range).insertContent(content).run();
}

export const wikiSlashGroupLabels: Record<WikiSlashGroup, string> = {
  basic: "Basic",
  lists: "Lists",
  blocks: "Blocks",
  media: "Media",
};

export const wikiSlashCommands: WikiSlashCommand[] = [
  {
    id: "paragraph",
    label: "Text",
    group: "basic",
    search: "text paragraph normal",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).setParagraph().run();
    },
  },
  {
    id: "heading-1",
    label: "Heading 1",
    group: "basic",
    search: "heading title h1",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .toggleHeading({ level: 1 })
        .run();
    },
  },
  {
    id: "heading-2",
    label: "Heading 2",
    group: "basic",
    search: "heading title h2",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .toggleHeading({ level: 2 })
        .run();
    },
  },
  {
    id: "heading-3",
    label: "Heading 3",
    group: "basic",
    search: "heading title h3",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .toggleHeading({ level: 3 })
        .run();
    },
  },
  {
    id: "bullet-list",
    label: "Bulleted list",
    group: "lists",
    search: "list bullet unordered",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    id: "ordered-list",
    label: "Numbered list",
    group: "lists",
    search: "list ordered numbered",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    id: "task-list",
    label: "To-do list",
    group: "lists",
    search: "todo to-do checklist checkbox task list",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleTaskList().run();
    },
  },
  {
    id: "blockquote",
    label: "Quote",
    group: "blocks",
    search: "quote blockquote",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    id: "code-block",
    label: "Code block",
    group: "blocks",
    search: "code snippet",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
    },
  },
  {
    id: "divider",
    label: "Divider",
    group: "blocks",
    search: "divider horizontal rule hr",
    run: (editor, range) =>
      insertBlock(editor, range, { type: "horizontalRule" }),
  },
  {
    id: "table",
    label: "Table",
    group: "blocks",
    search: "table grid",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertTable({ cols: 3, rows: 3, withHeaderRow: true })
        .run();
    },
  },
  {
    id: "callout",
    label: "Callout",
    hint: "Highlighted note",
    group: "blocks",
    search: "callout note tip warning info",
    run: (editor, range) =>
      insertBlock(editor, range, {
        type: "wikiCallout",
        attrs: { emoji: "💡" },
        content: [{ type: "paragraph" }],
      }),
  },
  {
    id: "columns",
    label: "Columns",
    hint: "2 or 3 columns",
    group: "blocks",
    search: "columns layout two three",
    run: (editor, range) =>
      insertBlock(editor, range, {
        type: "wikiColumns",
        attrs: { count: 2 },
        content: [
          { type: "wikiColumn", content: [{ type: "paragraph" }] },
          { type: "wikiColumn", content: [{ type: "paragraph" }] },
        ],
      }),
  },
  {
    id: "toc",
    label: "Table of contents",
    group: "blocks",
    search: "toc contents outline headings",
    run: (editor, range) => insertBlock(editor, range, { type: "wikiToc" }),
  },
  {
    id: "subpages",
    label: "Sub-pages",
    group: "blocks",
    search: "subpages children pages",
    run: (editor, range) =>
      insertBlock(editor, range, { type: "wikiSubpages" }),
  },
  {
    id: "database",
    label: "Embed collection",
    group: "blocks",
    search: "database collection embed",
    run: (editor, range) =>
      insertBlock(editor, range, {
        type: "wikiDatabase",
        attrs: { collectionId: "" },
      }),
  },
  {
    id: "bookmark",
    label: "Bookmark",
    hint: "Link or video embed",
    group: "media",
    search: "bookmark link embed url youtube vimeo",
    run: (editor, range) =>
      insertBlock(editor, range, {
        type: "wikiBookmark",
        attrs: { url: "" },
      }),
  },
  {
    id: "mermaid",
    label: "Diagram",
    hint: "Mermaid",
    group: "media",
    search: "mermaid diagram flowchart graph",
    run: (editor, range) =>
      insertBlock(editor, range, {
        type: "codeBlock",
        attrs: { language: "mermaid" },
        content: [{ type: "text", text: "graph TD\n  A[Start] --> B[Done]" }],
      }),
  },
];

export function filterWikiSlashCommands(query: string): WikiSlashCommand[] {
  const q = query.trim().toLowerCase();
  if (!q) return wikiSlashCommands;
  return wikiSlashCommands.filter(
    (command) =>
      command.label.toLowerCase().includes(q) ||
      command.search.toLowerCase().includes(q) ||
      (command.hint?.toLowerCase().includes(q) ?? false),
  );
}

export function groupWikiSlashCommands(commands: WikiSlashCommand[]) {
  const order: WikiSlashGroup[] = ["basic", "lists", "blocks", "media"];
  return order
    .map((group) => ({
      group,
      title: wikiSlashGroupLabels[group],
      items: commands.filter((command) => command.group === group),
    }))
    .filter((section) => section.items.length > 0);
}
