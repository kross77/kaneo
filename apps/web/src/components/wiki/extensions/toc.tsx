import { mergeAttributes, Node } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

type TocEntry = {
  pos: number;
  level: number;
  text: string;
};

function collectHeadings(editor: Editor): TocEntry[] {
  const out: TocEntry[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== "heading") return;
    out.push({
      pos,
      level: Number(node.attrs.level ?? 1),
      text: node.textContent.trim() || "Untitled",
    });
  });
  return out;
}

function TocView({ editor }: { editor: Editor }) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<TocEntry[]>(() =>
    collectHeadings(editor),
  );

  useEffect(() => {
    const sync = () => setEntries(collectHeadings(editor));
    sync();
    editor.on("update", sync);
    return () => {
      editor.off("update", sync);
    };
  }, [editor]);

  return (
    <NodeViewWrapper className="wiki-toc" contentEditable={false}>
      <div className="wiki-toc-title">
        {t("wiki:contents", { defaultValue: "Contents" })}
      </div>
      {entries.length === 0 ? (
        <div className="wiki-toc-empty">
          {t("wiki:noHeadings", { defaultValue: "No headings." })}
        </div>
      ) : (
        entries.map((entry) => (
          <button
            key={`${entry.pos}-${entry.text}`}
            type="button"
            className="wiki-toc-entry"
            style={{ paddingLeft: 8 + (entry.level - 1) * 14 }}
            onClick={() => {
              editor
                .chain()
                .focus()
                .setTextSelection(entry.pos + 1)
                .run();
              const dom = editor.view.nodeDOM(entry.pos);
              if (dom instanceof HTMLElement) {
                dom.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
          >
            {entry.text}
          </button>
        ))
      )}
    </NodeViewWrapper>
  );
}

export const WikiToc = Node.create({
  name: "wikiToc",
  group: "block",
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-toc"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-toc",
        class: "wiki-toc",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(TocView);
  },
});
