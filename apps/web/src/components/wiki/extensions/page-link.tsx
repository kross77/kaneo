import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { useWikiEditorContextOptional } from "./wiki-editor-context";

function PageLinkView({
  node,
}: {
  node: { attrs: { pageId: string; label: string } };
}) {
  const ctx = useWikiEditorContextOptional();
  const pageId = node.attrs.pageId || "";
  const page = ctx?.pages.find((item) => item.id === pageId);
  const label = node.attrs.label || page?.title || pageId || "Page";

  return (
    <NodeViewWrapper as="span" className="wiki-page-link-node">
      <button
        type="button"
        className="wiki-page-link"
        contentEditable={false}
        onClick={(event) => {
          event.preventDefault();
          if (pageId) ctx?.onNavigatePage(pageId);
        }}
      >
        {page?.icon ? `${page.icon} ` : ""}
        {label}
      </button>
    </NodeViewWrapper>
  );
}

export const KaneoPageLink = Node.create({
  name: "kaneoPageLink",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      pageId: { default: "" },
      label: { default: "" },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-page-id]",
        getAttrs: (element) => {
          if (typeof element === "string") return false;
          return {
            pageId: element.getAttribute("data-page-id") ?? "",
            label: element.textContent ?? "",
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const label = HTMLAttributes.label || HTMLAttributes.pageId;
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-page-id": HTMLAttributes.pageId,
        class: "wiki-page-link",
      }),
      label,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PageLinkView);
  },
});
