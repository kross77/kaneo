import "@blocknote/core/fonts/inter.css";
import "@mantine/core/styles.css";
import "@blocknote/mantine/style.css";

import { filterSuggestionItems, type PartialBlock } from "@blocknote/core";
import { BlockNoteView } from "@blocknote/mantine";
import {
  FormattingToolbarController,
  SuggestionMenuController,
  getDefaultReactSlashMenuItems,
  useCreateBlockNote,
} from "@blocknote/react";
import { MantineProvider } from "@mantine/core";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useUpdateWikiPageContent } from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiPages from "@/hooks/queries/wiki/use-wiki-pages";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { HttpError } from "@/lib/http-error";
import { toast } from "@/lib/toast";
import { useUserPreferencesStore } from "@/store/user-preferences";
import type { WikiPage } from "@/types/wiki";
import WikiPageHead from "../wiki-page-head";
import { WikiCommentToolbar } from "./comment-toolbar";
import { asBlockNoteBlocks, toBlockNoteDocument } from "./content";
import { wikiSchema } from "./schema";

type WikiBlockNoteEditorProps = {
  workspaceId: string;
  page: WikiPage;
};

const SAVE_DELAY_MS = 800;

function useResolvedColorScheme(): "light" | "dark" {
  const theme = useUserPreferencesStore((s) => s.theme);
  return useMemo(() => {
    if (theme === "dark") return "dark";
    if (theme === "light") return "light";
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }, [theme]);
}

export default function WikiBlockNoteEditor({
  workspaceId,
  page,
}: WikiBlockNoteEditorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: pages = [] } = useWikiPages(workspaceId);
  const { canUpdateWiki } = useWorkspacePermission();
  const canEdit = canUpdateWiki();
  const updateContent = useUpdateWikiPageContent(workspaceId);
  const colorScheme = useResolvedColorScheme();

  const docGenRef = useRef(page.docGen);
  const pageIdRef = useRef(page.id);
  const canEditRef = useRef(canEdit);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  canEditRef.current = canEdit;

  const initialContent = useMemo(
    () => asBlockNoteBlocks(page.content),
    // Only seed on mount / page id change — remount via key below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page.id],
  );

  const editor = useCreateBlockNote(
    {
      schema: wikiSchema,
      initialContent,
    },
    [page.id],
  );

  const saveDocument = useCallback(
    (blocks: PartialBlock[]) => {
      if (!canEditRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        updateContent.mutate(
          {
            pageId: pageIdRef.current,
            content: toBlockNoteDocument(blocks) as unknown as Record<
              string,
              unknown
            >,
            expectedDocGen: docGenRef.current,
          },
          {
            onSuccess: (updated) => {
              docGenRef.current = updated.docGen;
            },
            onError: (error) => {
              if (error instanceof HttpError && error.status === 409) {
                toast.error(t("wiki:saveConflict"));
              }
            },
          },
        );
      }, SAVE_DELAY_MS);
    },
    [t, updateContent],
  );

  useEffect(() => {
    return editor.onChange((ed) => {
      saveDocument(ed.document as PartialBlock[]);
    });
  }, [editor, saveDocument]);

  useEffect(() => {
    pageIdRef.current = page.id;
    docGenRef.current = page.docGen;
  }, [page.id, page.docGen]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onNavigate = (event: Event) => {
      const pageId = (event as CustomEvent<string>).detail;
      if (!pageId) return;
      navigate({
        to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
        params: { workspaceId, pageId },
      });
    };
    window.addEventListener("kaneo:wiki-navigate", onNavigate);
    return () => window.removeEventListener("kaneo:wiki-navigate", onNavigate);
  }, [navigate, workspaceId]);

  const getSlashItems = useCallback(
    async (query: string) =>
      filterSuggestionItems(getDefaultReactSlashMenuItems(editor), query),
    [editor],
  );

  const getMentionItems = useCallback(
    async (query: string) => {
      const q = query.trim().toLowerCase();
      return pages
        .filter((p) => !q || p.title.toLowerCase().includes(q))
        .slice(0, 20)
        .map((p) => ({
          title: p.title || t("wiki:untitled"),
          onItemClick: () => {
            editor.insertInlineContent([
              {
                type: "pageLink",
                props: {
                  pageId: p.id,
                  label: p.title || t("wiki:untitled"),
                },
              },
              " ",
            ]);
          },
        }));
    },
    [editor, pages, t],
  );

  return (
    <div className="w-full">
      <WikiPageHead
        workspaceId={workspaceId}
        page={page}
        canEdit={canEdit}
        onTitleEnter={() => editor.focus()}
      />
      <div className="wiki-blocknote-stack px-8 pb-16">
        <MantineProvider forceColorScheme={colorScheme}>
          <BlockNoteView
            editor={editor}
            theme={colorScheme}
            editable={canEdit}
            slashMenu={false}
            formattingToolbar={false}
          >
            <FormattingToolbarController
              formattingToolbar={() => <WikiCommentToolbar editor={editor} />}
            />
            <SuggestionMenuController
              triggerCharacter="/"
              getItems={getSlashItems}
            />
            <SuggestionMenuController
              triggerCharacter="@"
              getItems={getMentionItems}
            />
          </BlockNoteView>
        </MantineProvider>
      </div>
    </div>
  );
}
