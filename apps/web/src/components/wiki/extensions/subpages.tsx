import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useWikiEditorContextOptional } from "./wiki-editor-context";

function SubpagesView() {
  const { t } = useTranslation();
  const ctx = useWikiEditorContextOptional();

  const kids = useMemo(() => {
    if (!ctx) return [];
    return ctx.pages
      .filter((page) => page.parentId === ctx.pageId && !page.trashedAt)
      .sort((a, b) => a.position - b.position);
  }, [ctx]);

  return (
    <NodeViewWrapper className="wiki-toc wiki-subpages" contentEditable={false}>
      <div className="wiki-toc-title">
        {t("wiki:subpages", { defaultValue: "Sub-pages" })}
      </div>
      {!ctx || kids.length === 0 ? (
        <div className="wiki-toc-empty">
          {t("wiki:noSubpages", { defaultValue: "No sub-pages" })}
        </div>
      ) : (
        kids.map((page) => (
          <button
            key={page.id}
            type="button"
            className="wiki-toc-entry"
            onClick={() => ctx.onNavigatePage(page.id)}
            title={page.title || t("wiki:untitled")}
          >
            {page.icon ? `${page.icon} ` : ""}
            {page.title || t("wiki:untitled")}
          </button>
        ))
      )}
    </NodeViewWrapper>
  );
}

export const WikiSubpages = Node.create({
  name: "wikiSubpages",
  group: "block",
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-subpages"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-subpages",
        class: "wiki-subpages",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SubpagesView);
  },
});
