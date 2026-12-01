import { useNavigate } from "@tanstack/react-router";
import { BookOpen, MessageSquare, PanelRight, Plus } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { useCreateWikiPage } from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiPage from "@/hooks/queries/wiki/use-wiki-page";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import WikiCollectionView from "./wiki-collection-view";
import WikiCommentsPanel from "./wiki-comments-panel";
import WikiHistoryPanel from "./wiki-history-panel";
import WikiPageEditor from "./wiki-page-editor";
import { useWikiShellUi, WikiShellUiProvider } from "./wiki-shell-ui";
import WikiToolbar from "./wiki-toolbar";

type WikiShellProps = {
  workspaceId: string;
  pageId?: string;
};

function WikiShellInner({ workspaceId, pageId }: WikiShellProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: page, isLoading: pageLoading } = useWikiPage(
    workspaceId,
    pageId,
    Boolean(pageId),
  );
  const { canCreateWiki } = useWorkspacePermission();
  const createPage = useCreateWikiPage(workspaceId);
  const { sidePanel, setSidePanel } = useWikiShellUi();

  const headerActions = useMemo(() => {
    if (!canCreateWiki()) return null;
    return (
      <div className="flex gap-1">
        <Button
          size="xs"
          variant="outline"
          className="gap-1"
          onClick={() =>
            createPage.mutate(
              { type: "doc", title: t("wiki:untitled") },
              {
                onSuccess: (created) =>
                  navigate({
                    to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
                    params: { workspaceId, pageId: created.id },
                  }),
              },
            )
          }
        >
          <Plus className="h-3 w-3" />
          {t("wiki:newPage")}
        </Button>
        <Button
          size="xs"
          variant="outline"
          className="gap-1"
          onClick={() =>
            createPage.mutate(
              { type: "collection", title: t("wiki:newCollection") },
              {
                onSuccess: (created) =>
                  navigate({
                    to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
                    params: { workspaceId, pageId: created.id },
                  }),
              },
            )
          }
        >
          <BookOpen className="h-3 w-3" />
          {t("wiki:newCollection")}
        </Button>
      </div>
    );
  }, [canCreateWiki, createPage, navigate, t, workspaceId]);

  return (
    <>
      <PageTitle title={t("wiki:pageTitle")} />
      <WorkspaceLayout
        title={t("wiki:pageTitle")}
        headerActions={headerActions}
      >
        <div className="flex h-[calc(100vh-8rem)] min-h-[480px] overflow-hidden rounded-lg border">
          <main className="flex min-w-0 flex-1 flex-col">
            {!pageId ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <p className="text-muted-foreground">{t("wiki:empty")}</p>
                {canCreateWiki() ? (
                  <Button
                    onClick={() =>
                      createPage.mutate(
                        { type: "doc", title: t("wiki:untitled") },
                        {
                          onSuccess: (created) =>
                            navigate({
                              to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
                              params: {
                                workspaceId,
                                pageId: created.id,
                              },
                            }),
                        },
                      )
                    }
                  >
                    <Plus className="h-4 w-4" />
                    {t("wiki:newPage")}
                  </Button>
                ) : null}
              </div>
            ) : pageLoading || !page ? (
              <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                …
              </div>
            ) : (
              <>
                <div className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                  <WikiToolbar workspaceId={workspaceId} page={page} />
                </div>
                <div className="flex min-h-0 flex-1">
                  <div className="min-w-0 flex-1 overflow-y-auto">
                    {page.type === "collection" ? (
                      <WikiCollectionView
                        workspaceId={workspaceId}
                        page={page}
                      />
                    ) : (
                      <WikiPageEditor workspaceId={workspaceId} page={page} />
                    )}
                  </div>
                  {sidePanel ? (
                    <div className="w-72 shrink-0 overflow-y-auto border-l">
                      {sidePanel === "comments" ? (
                        <WikiCommentsPanel
                          workspaceId={workspaceId}
                          pageId={page.id}
                        />
                      ) : (
                        <WikiHistoryPanel
                          workspaceId={workspaceId}
                          pageId={page.id}
                        />
                      )}
                    </div>
                  ) : null}
                </div>
                <div className="flex gap-1 border-t px-2 py-1">
                  <Button
                    size="xs"
                    variant={sidePanel === "comments" ? "secondary" : "ghost"}
                    onClick={() =>
                      setSidePanel(sidePanel === "comments" ? null : "comments")
                    }
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {t("wiki:comments")}
                  </Button>
                  <Button
                    size="xs"
                    variant={sidePanel === "history" ? "secondary" : "ghost"}
                    onClick={() =>
                      setSidePanel(sidePanel === "history" ? null : "history")
                    }
                  >
                    <PanelRight className="h-3.5 w-3.5" />
                    {t("wiki:history")}
                  </Button>
                </div>
              </>
            )}
          </main>
        </div>
      </WorkspaceLayout>
    </>
  );
}

export default function WikiShell(props: WikiShellProps) {
  return (
    <WikiShellUiProvider>
      <WikiShellInner {...props} />
    </WikiShellUiProvider>
  );
}
