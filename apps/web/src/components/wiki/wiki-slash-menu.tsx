import type { Editor } from "@tiptap/core";
import { useMemo } from "react";
import { cn } from "@/lib/cn";
import {
  filterWikiSlashCommands,
  groupWikiSlashCommands,
  type WikiSlashCommand,
} from "./wiki-slash-commands";

type SlashRange = { from: number; to: number };

type WikiSlashMenuProps = {
  editor: Editor;
  query: string;
  range: SlashRange;
  selectedIndex: number;
  top: number;
  left: number;
  onClose: () => void;
  onHoverIndex: (index: number) => void;
};

export default function WikiSlashMenu({
  editor,
  query,
  range,
  selectedIndex,
  top,
  left,
  onClose,
  onHoverIndex,
}: WikiSlashMenuProps) {
  const items = useMemo(() => filterWikiSlashCommands(query), [query]);
  const sections = useMemo(() => groupWikiSlashCommands(items), [items]);

  const run = (command: WikiSlashCommand) => {
    command.run(editor, range);
    onClose();
  };

  if (items.length === 0) {
    return (
      <div
        className="kaneo-tiptap-slash-menu"
        style={{ top, left, position: "fixed" }}
      >
        <div className="kaneo-tiptap-slash-empty">No matches</div>
      </div>
    );
  }

  const sectionOffsets = sections.map((_, sectionIndex) =>
    sections
      .slice(0, sectionIndex)
      .reduce((sum, section) => sum + section.items.length, 0),
  );

  return (
    <div
      className="kaneo-tiptap-slash-menu max-h-[min(22rem,70vh)] overflow-y-auto"
      style={{ top, left, position: "fixed" }}
    >
      {sections.map((section, sectionIndex) => (
        <div key={section.group} className="kaneo-tiptap-slash-group">
          <div className="kaneo-tiptap-slash-group-title">{section.title}</div>
          {section.items.map((command, itemIndex) => {
            const index = (sectionOffsets[sectionIndex] ?? 0) + itemIndex;
            return (
              <button
                key={command.id}
                type="button"
                className={cn(
                  "kaneo-tiptap-slash-item",
                  index === selectedIndex && "is-selected",
                )}
                onMouseEnter={() => onHoverIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  run(command);
                }}
              >
                <span className="kaneo-tiptap-slash-label">
                  {command.label}
                  {command.hint ? (
                    <span className="ml-2 text-[0.68rem] text-muted-foreground">
                      {command.hint}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
