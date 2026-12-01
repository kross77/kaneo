import {
  BlockNoteSchema,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
} from "@blocknote/core";
import { createReactInlineContentSpec } from "@blocknote/react";

export const pageLinkSpec = createReactInlineContentSpec(
  {
    type: "pageLink",
    propSchema: {
      pageId: { default: "" },
      label: { default: "" },
    },
    content: "none",
  } as const,
  {
    render: (props) => (
      <button
        type="button"
        className="wiki-page-link"
        contentEditable={false}
        data-page-id={props.inlineContent.props.pageId}
        onClick={() => {
          window.dispatchEvent(
            new CustomEvent("kaneo:wiki-navigate", {
              detail: props.inlineContent.props.pageId,
            }),
          );
        }}
      >
        <span className="wiki-page-link-icon" aria-hidden>
          🔗
        </span>
        {props.inlineContent.props.label || "Untitled"}
      </button>
    ),
  },
);

export const wikiSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
  },
  inlineContentSpecs: {
    ...defaultInlineContentSpecs,
    pageLink: pageLinkSpec,
  },
});

export type WikiBlockNoteEditor = typeof wikiSchema.BlockNoteEditor;
