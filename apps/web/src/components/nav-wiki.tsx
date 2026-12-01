import { useNavigate, useParams } from "@tanstack/react-router";
import { ChevronRight, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
} from "@/components/ui/sidebar";
import WikiTree from "@/components/wiki/wiki-tree";
import { useCreateWikiPage } from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiPages from "@/hooks/queries/wiki/use-wiki-pages";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";

export function NavWiki() {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const { data: pages = [], isLoading } = useWikiPages(
    workspace?.id ?? "",
    Boolean(workspace?.id),
  );
  const { canCreateWiki } = useWorkspacePermission();
  const createPage = useCreateWikiPage(workspace?.id ?? "");
  const navigate = useNavigate();
  const { pageId: activePageId } = useParams({ strict: false });

  if (!workspace) return null;

  const handleCreatePage = () => {
    if (!canCreateWiki() || createPage.isPending) return;
    createPage.mutate(
      { type: "doc", title: t("wiki:untitled") },
      {
        onSuccess: (created) =>
          navigate({
            to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
            params: { workspaceId: workspace.id, pageId: created.id },
          }),
      },
    );
  };

  return (
    <Collapsible defaultOpen className="group/collapsible">
      <SidebarGroup className="group-data-[collapsible=icon]:hidden gap-1 p-2 pt-1">
        <CollapsibleTrigger
          className="data-panel-open:[&_svg]:rotate-90"
          render={
            <SidebarGroupLabel className="h-7 cursor-pointer justify-start gap-1 px-0 text-sidebar-accent-foreground" />
          }
        >
          <span>{t("navigation:sidebar.wiki")}</span>
          <ChevronRight className="h-3.5 w-3.5 text-sidebar-foreground/60 transition-transform duration-200" />
        </CollapsibleTrigger>
        {canCreateWiki() ? (
          <SidebarGroupAction
            className="top-2 right-2 text-sidebar-foreground/70"
            title={t("wiki:newPage")}
            onClick={handleCreatePage}
          >
            <Plus />
            <span className="sr-only">{t("wiki:newPage")}</span>
          </SidebarGroupAction>
        ) : null}
        <CollapsiblePanel className="-m-1 p-1">
          <SidebarGroupContent>
            {isLoading ? (
              <p className="px-2 py-1 text-sm text-muted-foreground">…</p>
            ) : (
              <WikiTree
                workspaceId={workspace.id}
                pages={pages}
                activePageId={activePageId}
                variant="sidebar"
              />
            )}
          </SidebarGroupContent>
        </CollapsiblePanel>
      </SidebarGroup>
    </Collapsible>
  );
}
