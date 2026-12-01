import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useWikiEditorContextOptional } from "./wiki-editor-context";

function DatabaseEmbedView({
  node,
  updateAttributes,
  editor,
}: {
  node: { attrs: { collectionId: string } };
  updateAttributes: (attrs: { collectionId: string }) => void;
  editor: { isEditable: boolean };
}) {
  const { t } = useTranslation();
  const ctx = useWikiEditorContextOptional();
  const collectionId = node.attrs.collectionId || "";
  const [query, setQuery] = useState("");

  const collections = useMemo(() => {
    if (!ctx) return [];
    const q = query.trim().toLowerCase();
    return ctx.pages
      .filter((page) => page.type === "collection" && !page.trashedAt)
      .filter((page) => (page.title || "").toLowerCase().includes(q));
  }, [ctx, query]);

  const selected = ctx?.pages.find((page) => page.id === collectionId);

  if (!collectionId) {
    return (
      <NodeViewWrapper className="wiki-db-picker" contentEditable={false}>
        <input
          placeholder={t("wiki:searchCollections", {
            defaultValue: "Search collections…",
          })}
          value={query}
          autoFocus
          disabled={!editor.isEditable}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
        />
        <div className="wiki-db-picker-list">
          {collections.length === 0 ? (
            <div className="wiki-toc-empty">
              {t("wiki:noCollectionFound", {
                defaultValue: "No collection found",
              })}
            </div>
          ) : (
            collections.slice(0, 8).map((page) => (
              <button
                key={page.id}
                type="button"
                disabled={!editor.isEditable}
                onClick={() => updateAttributes({ collectionId: page.id })}
              >
                <Table2 className="size-3.5 shrink-0" />
                {page.title || t("wiki:untitled")}
              </button>
            ))
          )}
        </div>
      </NodeViewWrapper>
    );
  }

  if (!selected) {
    return (
      <NodeViewWrapper className="wiki-db-missing" contentEditable={false}>
        {t("wiki:collectionUnavailable", {
          defaultValue: "This collection is no longer available.",
        })}
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper className="wiki-db-embed" contentEditable={false}>
      <button
        type="button"
        className="wiki-db-title"
        onClick={() => ctx?.onNavigatePage(selected.id)}
      >
        <Table2 className="size-4 shrink-0" />
        {selected.title || t("wiki:untitled")}
        <span className="wiki-db-open">
          {t("wiki:openAsPage", { defaultValue: "Open as page ↗" })}
        </span>
      </button>
    </NodeViewWrapper>
  );
}

export const WikiDatabaseEmbed = Node.create({
  name: "wikiDatabase",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      collectionId: { default: "" },
      local: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-database"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-database",
        "data-collection-id": HTMLAttributes.collectionId,
        class: "wiki-db-embed",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DatabaseEmbedView);
  },
});
