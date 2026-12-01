import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

function safeHref(url: string): string {
  try {
    const protocol = new URL(
      url,
      window.location.origin,
    ).protocol.toLowerCase();
    return protocol === "http:" ||
      protocol === "https:" ||
      protocol === "mailto:"
      ? url
      : "#";
  } catch {
    return "#";
  }
}

function embedSrc(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = parsed.searchParams.get("v");
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (host === "vimeo.com") {
      const id = parsed.pathname.slice(1).split("/")[0];
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    // ignore
  }
  return null;
}

function BookmarkView({
  node,
  updateAttributes,
  editor,
}: {
  node: { attrs: { url: string } };
  updateAttributes: (attrs: { url: string }) => void;
  editor: { isEditable: boolean };
}) {
  const { t } = useTranslation();
  const url = node.attrs.url || "";
  const [draft, setDraft] = useState("");

  if (!url) {
    return (
      <NodeViewWrapper className="wiki-bookmark-input" contentEditable={false}>
        <input
          placeholder={t("wiki:bookmarkPlaceholder", {
            defaultValue: "Paste a link (https://…) and press Enter",
          })}
          value={draft}
          autoFocus
          disabled={!editor.isEditable}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key !== "Enter" || !draft.trim()) return;
            let next = draft.trim();
            if (!/^https?:\/\//i.test(next)) next = `https://${next}`;
            updateAttributes({ url: next });
          }}
        />
      </NodeViewWrapper>
    );
  }

  const src = embedSrc(url);
  if (src) {
    return (
      <NodeViewWrapper className="wiki-embed" contentEditable={false}>
        <iframe
          src={src}
          title={url}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </NodeViewWrapper>
    );
  }

  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // keep raw
  }

  return (
    <NodeViewWrapper as="div" contentEditable={false}>
      <a
        className="wiki-bookmark"
        href={safeHref(url)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span aria-hidden>🔖</span>
        <span className="wiki-bookmark-body">
          <span className="wiki-bookmark-url">{url}</span>
          <span className="wiki-bookmark-host">{host}</span>
        </span>
      </a>
    </NodeViewWrapper>
  );
}

export const WikiBookmark = Node.create({
  name: "wikiBookmark",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      url: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="wiki-bookmark"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "wiki-bookmark",
        "data-url": HTMLAttributes.url,
        class: "wiki-bookmark",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(BookmarkView);
  },
});
