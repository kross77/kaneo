import { useNavigate } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-react";
import { type DragEvent, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  useCreateWikiPage,
  useMoveWikiPage,
  useTrashWikiPage,
} from "@/hooks/mutations/wiki/use-wiki-mutations";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import type { WikiPageMeta } from "@/types/wiki";
import {
  buildWikiChildrenMap,
  buildWikiTree,
  canDropWikiPage,
  resolveWikiDrop,
  resolveWikiDropZone,
  type WikiDropTarget,
  type WikiTreeNode,
} from "./wiki-tree-utils";

type WikiTreeProps = {
  workspaceId: string;
  pages: WikiPageMeta[];
  activePageId?: string;
  variant?: "panel" | "sidebar";
};

type TreeItemProps = {
  node: WikiTreeNode;
  workspaceId: string;
  depth: number;
  activePageId?: string;
  variant: "panel" | "sidebar";
  canReorder: boolean;
  draggingId: string | null;
  dropTarget: WikiDropTarget | null;
  onDragStart: (id: string, event: DragEvent<HTMLElement>) => void;
  onDragOver: (id: string, event: DragEvent<HTMLElement>) => void;
  onDragLeave: (id: string) => void;
  onDrop: (id: string, event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
};

function TreeItem({
  node,
  workspaceId,
  depth,
  activePageId,
  variant,
  canReorder,
  draggingId,
  dropTarget,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}: TreeItemProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const { canCreateWiki, canDeleteWiki } = useWorkspacePermission();
  const createPage = useCreateWikiPage(workspaceId);
  const trashPage = useTrashWikiPage(workspaceId);
  const hasChildren = node.children.length > 0;
  const Icon = node.type === "collection" ? FolderKanban : FileText;
  const isActive = activePageId === node.id;
  const isDragging = draggingId === node.id;
  const isDropTarget = dropTarget?.id === node.id;
  const dropZone = isDropTarget ? dropTarget.zone : null;

  const openPage = () =>
    navigate({
      to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
      params: { workspaceId, pageId: node.id },
    });

  const createChild = () =>
    createPage.mutate(
      {
        parentId: node.id,
        type: "doc",
        title: t("wiki:untitled"),
      },
      {
        onSuccess: (created) =>
          navigate({
            to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
            params: { workspaceId, pageId: created.id },
          }),
      },
    );

  const dropClasses = cn(
    dropZone === "inside" &&
      (variant === "sidebar"
        ? "bg-sidebar-accent/80 ring-1 ring-inset ring-sidebar-ring"
        : "bg-primary/10 ring-1 ring-inset ring-primary/40"),
    dropZone === "before" &&
      (variant === "sidebar" ? "border-t-sidebar-primary" : "border-t-primary"),
    dropZone === "after" &&
      (variant === "sidebar" ? "border-b-sidebar-primary" : "border-b-primary"),
    isDragging && "opacity-40",
  );

  const dragProps = canReorder
    ? {
        draggable: true,
        onDragStart: (event: DragEvent<HTMLElement>) =>
          onDragStart(node.id, event),
        onDragOver: (event: DragEvent<HTMLElement>) =>
          onDragOver(node.id, event),
        onDragLeave: () => onDragLeave(node.id),
        onDrop: (event: DragEvent<HTMLElement>) => onDrop(node.id, event),
        onDragEnd,
      }
    : {};

  const children = open
    ? node.children.map((child) => (
        <TreeItem
          key={child.id}
          node={child}
          workspaceId={workspaceId}
          depth={depth + 1}
          activePageId={activePageId}
          variant={variant}
          canReorder={canReorder}
          draggingId={draggingId}
          dropTarget={dropTarget}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onDragEnd={onDragEnd}
        />
      ))
    : null;

  if (variant === "sidebar") {
    return (
      <>
        <SidebarMenuItem
          className={cn(
            "flex items-center gap-0.5 border-y-2 border-transparent",
            dropClasses,
          )}
          {...dragProps}
        >
          <button
            type="button"
            className="flex size-5 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            style={{ marginLeft: depth * 12 }}
            onClick={() => hasChildren && setOpen((value) => !value)}
            aria-label={open ? "Collapse" : "Expand"}
            tabIndex={hasChildren ? 0 : -1}
          >
            {hasChildren ? (
              open ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )
            ) : (
              <span className="size-3.5" />
            )}
          </button>
          <SidebarMenuButton
            isActive={isActive}
            size="default"
            className="h-8 min-w-0 flex-1 cursor-grab text-sm active:cursor-grabbing"
            onClick={openPage}
          >
            <Icon aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              {node.title || t("wiki:untitled")}
            </span>
          </SidebarMenuButton>
          {(canCreateWiki() || canDeleteWiki()) && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuAction
                    showOnHover
                    className="static top-auto right-auto data-popup-open:opacity-100"
                  />
                }
              >
                <MoreHorizontal />
                <span className="sr-only">{t("navigation:sidebar.more")}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="min-w-44 rounded-lg"
                side="right"
                align="start"
              >
                {canCreateWiki() ? (
                  <DropdownMenuItem
                    className="h-7 cursor-pointer text-sm"
                    onClick={createChild}
                  >
                    <Plus className="text-muted-foreground" />
                    <span>{t("wiki:newPage")}</span>
                  </DropdownMenuItem>
                ) : null}
                {canDeleteWiki() ? (
                  <DropdownMenuItem
                    className="h-7 cursor-pointer text-sm text-destructive"
                    onClick={() => trashPage.mutate(node.id)}
                  >
                    <Trash2 className="text-destructive" />
                    <span>{t("wiki:trash")}</span>
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </SidebarMenuItem>
        {children}
      </>
    );
  }

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-0.5 rounded-md border-y-2 border-transparent pr-1 text-sm hover:bg-muted/60",
          isActive && "bg-muted",
          dropClasses,
        )}
        style={{ paddingLeft: depth * 12 + 4 }}
        {...dragProps}
      >
        <button
          type="button"
          className="flex h-7 w-5 shrink-0 items-center justify-center text-muted-foreground"
          onClick={() => hasChildren && setOpen((v) => !v)}
          aria-label={open ? "Collapse" : "Expand"}
        >
          {hasChildren ? (
            open ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )
          ) : null}
        </button>
        <button
          type="button"
          className="flex min-w-0 flex-1 cursor-grab items-center gap-1.5 py-1.5 text-left active:cursor-grabbing"
          onClick={openPage}
        >
          <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{node.title || t("wiki:untitled")}</span>
        </button>
        {(canCreateWiki() || canDeleteWiki()) && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100"
                />
              }
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canCreateWiki() ? (
                <DropdownMenuItem onClick={createChild}>
                  <Plus className="h-3.5 w-3.5" />
                  {t("wiki:newPage")}
                </DropdownMenuItem>
              ) : null}
              {canDeleteWiki() ? (
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => trashPage.mutate(node.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("wiki:trash")}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {children}
    </div>
  );
}

export default function WikiTree({
  workspaceId,
  pages,
  activePageId,
  variant = "panel",
}: WikiTreeProps) {
  const tree = useMemo(() => buildWikiTree(pages), [pages]);
  const { canUpdateWiki } = useWorkspacePermission();
  const canReorder = canUpdateWiki();
  const movePage = useMoveWikiPage(workspaceId);
  const dragIdRef = useRef<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<WikiDropTarget | null>(null);

  const handleDragStart = (id: string, event: DragEvent<HTMLElement>) => {
    if (!canReorder) return;
    dragIdRef.current = id;
    setDraggingId(id);
    event.dataTransfer.setData("text/plain", id);
    event.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (id: string, event: DragEvent<HTMLElement>) => {
    const dragId = dragIdRef.current;
    if (!dragId || !canDropWikiPage(pages, dragId, id)) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const rect = event.currentTarget.getBoundingClientRect();
    const zone = resolveWikiDropZone(event.clientY, rect.top, rect.height);
    setDropTarget((current) =>
      current?.id === id && current.zone === zone ? current : { id, zone },
    );
  };

  const handleDragLeave = (id: string) => {
    setDropTarget((current) => (current?.id === id ? null : current));
  };

  const handleDrop = (id: string, event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    const dragId = dragIdRef.current;
    const target = dropTarget;
    setDropTarget(null);
    setDraggingId(null);
    dragIdRef.current = null;

    if (!dragId || !target || target.id !== id) return;

    const result = resolveWikiDrop(pages, dragId, id, target.zone);
    if (!result) return;

    const { childrenMap, parentOf } = buildWikiChildrenMap(pages);
    const currentParentId = parentOf.get(dragId) ?? null;
    const currentIndex = (childrenMap.get(currentParentId) ?? []).findIndex(
      (page) => page.id === dragId,
    );
    if (
      currentParentId === result.parentId &&
      currentIndex === result.position
    ) {
      return;
    }

    movePage.mutate({
      pageId: dragId,
      parentId: result.parentId,
      position: result.position,
    });
  };

  const handleDragEnd = () => {
    dragIdRef.current = null;
    setDraggingId(null);
    setDropTarget(null);
  };

  const items = tree.map((node) => (
    <TreeItem
      key={node.id}
      node={node}
      workspaceId={workspaceId}
      depth={0}
      activePageId={activePageId}
      variant={variant}
      canReorder={canReorder}
      draggingId={draggingId}
      dropTarget={dropTarget}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onDragEnd={handleDragEnd}
    />
  ));

  if (variant === "sidebar") {
    return <SidebarMenu className="gap-0.5">{items}</SidebarMenu>;
  }

  return (
    <ScrollArea className="h-full pr-2">
      <div className="space-y-0.5 py-1">{items}</div>
    </ScrollArea>
  );
}
