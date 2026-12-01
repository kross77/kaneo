import {
  FormattingToolbar,
  getFormattingToolbarItems,
  useComponentsContext,
  useEditorState,
} from "@blocknote/react";
import { MessageSquarePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useWikiShellUi } from "../wiki-shell-ui";
import type { WikiBlockNoteEditor } from "./schema";

export function WikiCommentToolbar({
  editor,
}: {
  editor: WikiBlockNoteEditor;
}) {
  const { t } = useTranslation();
  const Components = useComponentsContext()!;
  const { openComments } = useWikiShellUi();

  const eligible = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const quote = current.getSelectedText().trim();
      return current.isEditable && quote.length > 0 && quote.length <= 2000;
    },
  });

  const select = () => {
    const quote = editor.getSelectedText().trim();
    if (!eligible || !quote) return;
    const blockId = editor.getTextCursorPosition().block.id;
    openComments({
      quote: quote.slice(0, 2000),
      from: 0,
      to: 0,
      blockId,
    });
  };

  return (
    <FormattingToolbar>
      {getFormattingToolbarItems()}
      <Components.FormattingToolbar.Button
        className="bn-button"
        label={t("wiki:commentSelection", {
          defaultValue: "Comment on selected text",
        })}
        mainTooltip={t("wiki:commentSelection", {
          defaultValue: "Comment on selected text",
        })}
        icon={<MessageSquarePlus size={17} />}
        isDisabled={!eligible}
        onClick={select}
      />
    </FormattingToolbar>
  );
}
