import type { AnyExtension } from "@tiptap/core";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import { WikiBookmark } from "./bookmark";
import { WikiCallout } from "./callout";
import { WikiColumn, WikiColumns } from "./columns";
import { WikiDatabaseEmbed } from "./database-embed";
import { KaneoPageLink } from "./page-link";
import { WikiSubpages } from "./subpages";
import { WikiToc } from "./toc";

export const wikiEditorExtensions: AnyExtension[] = [
  Underline,
  Link.configure({
    openOnClick: false,
    autolink: true,
    HTMLAttributes: { class: "text-primary underline underline-offset-2" },
  }),
  KaneoPageLink,
  WikiCallout,
  WikiToc,
  WikiSubpages,
  WikiBookmark,
  WikiDatabaseEmbed,
  WikiColumns,
  WikiColumn,
];

export {
  KaneoPageLink,
  WikiBookmark,
  WikiCallout,
  WikiColumn,
  WikiColumns,
  WikiDatabaseEmbed,
  WikiSubpages,
  WikiToc,
};
