import { useMutation, useQueryClient } from "@tanstack/react-query";
import createComment from "@/fetchers/wiki/create-comment";
import createPage from "@/fetchers/wiki/create-page";
import type { CreatePageInput } from "@/fetchers/wiki/create-page";
import createShare from "@/fetchers/wiki/create-share";
import deletePage from "@/fetchers/wiki/delete-page";
import exportPage from "@/fetchers/wiki/export-page";
import importCsv from "@/fetchers/wiki/import-csv";
import importMarkdown from "@/fetchers/wiki/import-markdown";
import movePage from "@/fetchers/wiki/move-page";
import restorePage from "@/fetchers/wiki/restore-page";
import restoreRevision from "@/fetchers/wiki/restore-revision";
import revokeShare from "@/fetchers/wiki/revoke-share";
import toggleFavorite from "@/fetchers/wiki/toggle-favorite";
import trashPage from "@/fetchers/wiki/trash-page";
import updatePageContent from "@/fetchers/wiki/update-page-content";
import updatePageMeta from "@/fetchers/wiki/update-page-meta";
import type { UpdatePageMetaInput } from "@/fetchers/wiki/update-page-meta";
import { invalidateWikiQueries } from "@/hooks/queries/wiki/invalidate-wiki";
import type { WikiPageMeta } from "@/types/wiki";

export function useCreateWikiPage(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Omit<CreatePageInput, "workspaceId">) =>
      createPage({ workspaceId, ...input }),
    onSuccess: (page) => {
      invalidateWikiQueries(queryClient, workspaceId, page.id);
    },
  });
}

export function useUpdateWikiPageMeta(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pageId,
      input,
    }: {
      pageId: string;
      input: UpdatePageMetaInput;
    }) => updatePageMeta(pageId, input),
    onSuccess: (page) => {
      queryClient.setQueryData(["wiki", workspaceId, "page", page.id], page);
      queryClient.invalidateQueries({
        queryKey: ["wiki", workspaceId, "pages"],
      });
    },
  });
}

export function useUpdateWikiPageContent(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pageId,
      content,
      expectedDocGen,
    }: {
      pageId: string;
      content: Record<string, unknown>;
      expectedDocGen: number;
    }) => updatePageContent(pageId, content, expectedDocGen),
    onSuccess: (page) => {
      // Patch cache in place — full invalidate refetched the page and the
      // editor used to reset content mid-typing.
      queryClient.setQueryData(["wiki", workspaceId, "page", page.id], page);
      queryClient.invalidateQueries({
        queryKey: ["wiki", workspaceId, "pages"],
      });
      queryClient.invalidateQueries({
        queryKey: ["wiki", workspaceId, "page", page.id, "revisions"],
      });
    },
  });
}

export function useMoveWikiPage(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pageId,
      parentId,
      position,
    }: {
      pageId: string;
      parentId: string | null;
      position: number;
    }) => movePage(pageId, { parentId, position }),
    onMutate: async ({ pageId, parentId, position }) => {
      const queryKey = ["wiki", workspaceId, "pages"] as const;
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<WikiPageMeta[]>(queryKey);
      if (!previous) return { previous };

      const moving = previous.find((page) => page.id === pageId);
      if (!moving) return { previous };

      const withoutMoving = previous.filter((page) => page.id !== pageId);
      const destination = withoutMoving
        .filter(
          (page) => !page.trashedAt && (page.parentId ?? null) === parentId,
        )
        .sort(
          (a, b) => a.position - b.position || a.title.localeCompare(b.title),
        );
      const insertAt = Math.max(0, Math.min(position, destination.length));
      const reorderedDestination = [
        ...destination.slice(0, insertAt),
        { ...moving, parentId, position: insertAt },
        ...destination.slice(insertAt),
      ].map((page, index) => ({ ...page, parentId, position: index }));

      const previousParentId = moving.parentId ?? null;
      const previousDestination =
        previousParentId === parentId
          ? []
          : withoutMoving
              .filter(
                (page) =>
                  !page.trashedAt &&
                  (page.parentId ?? null) === previousParentId,
              )
              .sort(
                (a, b) =>
                  a.position - b.position || a.title.localeCompare(b.title),
              )
              .map((page, index) => ({
                ...page,
                parentId: previousParentId,
                position: index,
              }));

      const byId = new Map<string, WikiPageMeta>();
      for (const page of withoutMoving) byId.set(page.id, page);
      for (const page of previousDestination) byId.set(page.id, page);
      for (const page of reorderedDestination) byId.set(page.id, page);

      queryClient.setQueryData(
        queryKey,
        previous.map((page) => byId.get(page.id) ?? page),
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          ["wiki", workspaceId, "pages"],
          context.previous,
        );
      }
    },
    onSettled: () => {
      invalidateWikiQueries(queryClient, workspaceId);
    },
  });
}

export function useTrashWikiPage(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pageId: string) => trashPage(pageId),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId);
    },
  });
}

export function useRestoreWikiPage(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pageId: string) => restorePage(pageId),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId);
    },
  });
}

export function useDeleteWikiPage(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pageId: string) => deletePage(pageId),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId);
    },
  });
}

export function useCreateWikiComment(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      body: string;
      blockId?: string;
      anchor?: Record<string, unknown>;
    }) => createComment(pageId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["wiki", workspaceId, "page", pageId, "comments"],
      });
    },
  });
}

export function useRestoreWikiRevision(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (revisionId: string) => restoreRevision(pageId, revisionId),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId, pageId);
    },
  });
}

export function useToggleWikiFavorite(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pageId,
      favorited,
    }: {
      pageId: string;
      favorited: boolean;
    }) => toggleFavorite(pageId, favorited),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["wiki", workspaceId, "favorites"],
      });
    },
  });
}

export function useCreateWikiShare(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createShare(pageId),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId, pageId);
    },
  });
}

export function useRevokeWikiShare(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => revokeShare(pageId),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId, pageId);
    },
  });
}

export function useExportWikiPage() {
  return useMutation({
    mutationFn: (pageId: string) => exportPage(pageId),
  });
}

export function useImportWikiMarkdown(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      markdown: string;
      parentId?: string;
    }) => importMarkdown(workspaceId, input),
    onSuccess: (page) => {
      invalidateWikiQueries(queryClient, workspaceId, page.id);
    },
  });
}

export function useImportWikiCsv(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      parentId: string;
      rows: { title: string; props?: Record<string, unknown> }[];
    }) => importCsv(workspaceId, input),
    onSuccess: () => {
      invalidateWikiQueries(queryClient, workspaceId);
    },
  });
}
