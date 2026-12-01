import type { Editor } from "@tiptap/core";
import {
  Bold,
  ChevronDown,
  Code,
  Italic,
  Link2,
  MessageSquarePlus,
  Strikethrough,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useMemo, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { BubbleLinkEditor } from "@/components/editor/bubble-link-editor";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import { cn } from "@/lib/cn";
import { useWikiShellUi } from "./wiki-shell-ui";

type BlockType =
  | "paragraph"
  | "heading1"
  | "heading2"
  | "heading3"
  | "bulletList"
  | "orderedList"
  | "taskList"
  | "blockquote"
  | "codeBlock";

type WikiBubbleToolbarProps = {
  editor: Editor;
  onKeepOpenChange?: (keepOpen: boolean) => void;
};

function keepSelection(event: MouseEvent) {
  event.preventDefault();
}

function currentBlockType(editor: Editor): BlockType {
  if (editor.isActive("heading", { level: 1 })) return "heading1";
  if (editor.isActive("heading", { level: 2 })) return "heading2";
  if (editor.isActive("heading", { level: 3 })) return "heading3";
  if (editor.isActive("bulletList")) return "bulletList";
  if (editor.isActive("orderedList")) return "orderedList";
  if (editor.isActive("taskList")) return "taskList";
  if (editor.isActive("blockquote")) return "blockquote";
  if (editor.isActive("codeBlock")) return "codeBlock";
  return "paragraph";
}

function applyBlockType(editor: Editor, type: BlockType) {
  const chain = editor.chain().focus();
  switch (type) {
    case "paragraph":
      chain.setParagraph().run();
      break;
    case "heading1":
      chain.toggleHeading({ level: 1 }).run();
      break;
    case "heading2":
      chain.toggleHeading({ level: 2 }).run();
      break;
    case "heading3":
      chain.toggleHeading({ level: 3 }).run();
      break;
    case "bulletList":
      chain.toggleBulletList().run();
      break;
    case "orderedList":
      chain.toggleOrderedList().run();
      break;
    case "taskList":
      chain.toggleTaskList().run();
      break;
    case "blockquote":
      chain.toggleBlockquote().run();
      break;
    case "codeBlock":
      chain.toggleCodeBlock().run();
      break;
  }
}

export default function WikiBubbleToolbar({
  editor,
  onKeepOpenChange,
}: WikiBubbleToolbarProps) {
  const { t } = useTranslation();
  const { openComments } = useWikiShellUi();
  const [isEditingLink, setIsEditingLink] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const setMenuOpenSafe = (open: boolean) => {
    setMenuOpen(open);
    onKeepOpenChange?.(open || isEditingLink);
  };

  const setEditingLinkSafe = (open: boolean) => {
    setIsEditingLink(open);
    onKeepOpenChange?.(open || menuOpen);
  };

  const blockTypes = useMemo(
    () =>
      [
        {
          value: "paragraph" as const,
          label: t("wiki:blockParagraph", { defaultValue: "Paragraph" }),
        },
        {
          value: "heading1" as const,
          label: t("wiki:blockHeading1", { defaultValue: "Heading 1" }),
        },
        {
          value: "heading2" as const,
          label: t("wiki:blockHeading2", { defaultValue: "Heading 2" }),
        },
        {
          value: "heading3" as const,
          label: t("wiki:blockHeading3", { defaultValue: "Heading 3" }),
        },
        {
          value: "bulletList" as const,
          label: t("wiki:blockBulletList", { defaultValue: "Bullet list" }),
        },
        {
          value: "orderedList" as const,
          label: t("wiki:blockOrderedList", { defaultValue: "Numbered list" }),
        },
        {
          value: "taskList" as const,
          label: t("wiki:blockTaskList", { defaultValue: "Checklist" }),
        },
        {
          value: "blockquote" as const,
          label: t("wiki:blockQuote", { defaultValue: "Quote" }),
        },
        {
          value: "codeBlock" as const,
          label: t("wiki:blockCode", { defaultValue: "Code block" }),
        },
      ] as const,
    [t],
  );

  const activeType = currentBlockType(editor);
  const activeLabel =
    blockTypes.find((item) => item.value === activeType)?.label ??
    blockTypes[0].label;

  const startComment = () => {
    const { from, to } = editor.state.selection;
    if (from === to) return;
    const quote = editor.state.doc.textBetween(from, to, " ").trim();
    if (!quote) return;
    const $from = editor.state.selection.$from;
    const blockId = String($from.before($from.depth) || from);
    openComments({
      quote: quote.slice(0, 2000),
      from,
      to,
      blockId,
    });
  };

  if (isEditingLink) {
    return (
      <BubbleLinkEditor
        editor={editor}
        buttonClassName="kaneo-tiptap-bubble-btn"
        onClose={() => setEditingLinkSafe(false)}
      />
    );
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpenSafe}>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="kaneo-tiptap-bubble-type"
              onMouseDown={keepSelection}
              title={t("wiki:blockType", { defaultValue: "Text style" })}
            />
          }
        >
          <span className="max-w-24 truncate">{activeLabel}</span>
          <ChevronDown className="size-3 opacity-70" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side="bottom"
          sideOffset={6}
          className="min-w-44"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            editor.commands.focus();
          }}
        >
          <DropdownMenuRadioGroup
            value={activeType}
            onValueChange={(value) => {
              applyBlockType(editor, value as BlockType);
              setMenuOpenSafe(false);
            }}
          >
            {blockTypes.map((item) => (
              <DropdownMenuRadioItem key={item.value} value={item.value}>
                {item.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <span className="kaneo-tiptap-bubble-separator" />

      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "kaneo-tiptap-bubble-btn",
          editor.isActive("bold") && "bg-accent text-accent-foreground",
        )}
        onMouseDown={keepSelection}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "kaneo-tiptap-bubble-btn",
          editor.isActive("italic") && "bg-accent text-accent-foreground",
        )}
        onMouseDown={keepSelection}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "kaneo-tiptap-bubble-btn",
          editor.isActive("underline") && "bg-accent text-accent-foreground",
        )}
        onMouseDown={keepSelection}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "kaneo-tiptap-bubble-btn",
          editor.isActive("strike") && "bg-accent text-accent-foreground",
        )}
        onMouseDown={keepSelection}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "kaneo-tiptap-bubble-btn",
          editor.isActive("code") && "bg-accent text-accent-foreground",
        )}
        onMouseDown={keepSelection}
        onClick={() => editor.chain().focus().toggleCode().run()}
      >
        <Code className="size-3.5" />
      </Button>

      <span className="kaneo-tiptap-bubble-separator" />

      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={cn(
          "kaneo-tiptap-bubble-btn",
          editor.isActive("link") && "bg-accent text-accent-foreground",
        )}
        onMouseDown={keepSelection}
        onClick={() => setEditingLinkSafe(true)}
      >
        <Link2 className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="kaneo-tiptap-bubble-btn"
        onMouseDown={keepSelection}
        onClick={startComment}
        title={t("wiki:commentSelection", {
          defaultValue: "Comment on selected text",
        })}
      >
        <MessageSquarePlus className="size-3.5" />
      </Button>
    </>
  );
}
