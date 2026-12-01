import { mergeAttributes, Node } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/core";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
} from "@tiptap/react";

function setColumnCount(
  editor: Editor,
  getPos: () => number | undefined,
  node: ProseMirrorNode,
  nextCount: number,
) {
  const pos = getPos();
  if (pos === undefined) return;

  const current = node.childCount;
  let tr = editor.state.tr.setNodeMarkup(pos, undefined, {
    ...node.attrs,
    count: nextCount,
  });

  if (nextCount > current) {
    const columnType = editor.schema.nodes.wikiColumn;
    if (!columnType) return;
    for (let i = current; i < nextCount; i += 1) {
      const insertAt = pos + 1 + tr.doc.nodeAt(pos)!.content.size;
      tr = tr.insert(
        insertAt,
        columnType.create(null, editor.schema.nodes.paragraph!.create()),
      );
    }
  } else if (nextCount < current) {
    // Drop trailing empty columns first when shrinking.
    let remaining = current;
    while (remaining > nextCount) {
      const parent = tr.doc.nodeAt(pos);
      if (!parent) break;
      const last = parent.child(parent.childCount - 1);
      const lastPos = pos + 1 + parent.content.size - last.nodeSize;
      tr = tr.delete(lastPos, lastPos + last.nodeSize);
      remaining -= 1;
    }
  }

  editor.view.dispatch(tr);
}

function ColumnsView({
  node,
  editor,
  getPos,
}: {
  node: ProseMirrorNode;
  editor: Editor;
  getPos: () => number | undefined;
}) {
  const count = Number(node.attrs.count) === 3 ? 3 : 2;

  return (
    <NodeViewWrapper className="wiki-columns" data-count={count}>
      {editor.isEditable ? (
        <div className="wiki-columns-bar" contentEditable={false}>
          {[2, 3].map((n) => (
            <button
              key={n}
              type="button"
              className={`wiki-columns-n${n === count ? " is-on" : ""}`}
              onClick={() => setColumnCount(editor, getPos, node, n)}
              title={`${n} columns`}
            >
              {n}
            </button>
          ))}
        </div>
      ) : null}
      <NodeViewContent className="wiki-columns-grid" as="div" />
    </NodeViewWrapper>
  );
}

export const WikiColumn = Node.create({
  name: "wikiColumn",
  content: "block+",
  isolating: true,
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-column"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-column",
        class: "wiki-column",
      }),
      0,
    ];
  },
});

export const WikiColumns = Node.create({
  name: "wikiColumns",
  group: "block",
  content: "wikiColumn+",
  defining: true,

  addAttributes() {
    return {
      count: { default: 2 },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-columns"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-columns",
        class: "wiki-columns",
        "data-count": String(HTMLAttributes.count ?? 2),
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnsView);
  },
});
