import { mergeAttributes, Node } from "@tiptap/core";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
} from "@tiptap/react";

const CALLOUT_TONES: Record<string, string> = {
  "💡": "neutral",
  "⚠️": "warning",
  "❗": "danger",
  "✅": "success",
  "📌": "neutral",
  "🔥": "amber",
  ℹ️: "info",
};
const CALLOUT_EMOJIS = Object.keys(CALLOUT_TONES);

function CalloutView({
  node,
  updateAttributes,
  editor,
}: {
  node: { attrs: { emoji: string } };
  updateAttributes: (attrs: { emoji: string }) => void;
  editor: { isEditable: boolean };
}) {
  const emoji = node.attrs.emoji || "💡";
  const cycle = () => {
    if (!editor.isEditable) return;
    const i = CALLOUT_EMOJIS.indexOf(emoji);
    updateAttributes({
      emoji: CALLOUT_EMOJIS[(i + 1) % CALLOUT_EMOJIS.length]!,
    });
  };

  return (
    <NodeViewWrapper
      className="wiki-callout"
      data-tone={CALLOUT_TONES[emoji] ?? "neutral"}
    >
      <button
        type="button"
        className="wiki-callout-emoji"
        contentEditable={false}
        title="Change symbol"
        onClick={cycle}
      >
        {emoji}
      </button>
      <NodeViewContent className="wiki-callout-content" />
    </NodeViewWrapper>
  );
}

export const WikiCallout = Node.create({
  name: "wikiCallout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      emoji: { default: "💡" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-callout",
        class: "wiki-callout",
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});
