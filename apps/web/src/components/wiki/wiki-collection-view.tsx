import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCreateWikiPage,
  useUpdateWikiPageMeta,
} from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiPages from "@/hooks/queries/wiki/use-wiki-pages";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import type { PropDef, ViewDef, WikiPage } from "@/types/wiki";
import WikiPageHead from "./wiki-page-head";

type WikiCollectionViewProps = {
  workspaceId: string;
  page: WikiPage;
};

export default function WikiCollectionView({
  workspaceId,
  page,
}: WikiCollectionViewProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: allPages = [] } = useWikiPages(workspaceId);
  const { canCreateWiki, canUpdateWiki } = useWorkspacePermission();
  const createPage = useCreateWikiPage(workspaceId);
  const updateMeta = useUpdateWikiPageMeta(workspaceId);

  const schema = (page.collection?.schema ?? []) as PropDef[];
  const views = (page.collection?.views ?? []) as ViewDef[];
  const activeView = views[0];
  const isBoard = activeView?.type === "board";
  const groupBy = activeView?.groupBy;

  const children = useMemo(
    () =>
      allPages
        .filter((p) => p.parentId === page.id && !p.trashedAt)
        .sort((a, b) => a.position - b.position),
    [allPages, page.id],
  );

  const [newTitle, setNewTitle] = useState("");

  const columns = schema.length
    ? schema
    : [{ id: "title", name: t("wiki:untitled"), type: "title" }];

  const addRow = () => {
    const title = newTitle.trim() || t("wiki:untitled");
    createPage.mutate(
      { parentId: page.id, type: "doc", title },
      {
        onSuccess: (created) => {
          setNewTitle("");
          navigate({
            to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
            params: { workspaceId, pageId: created.id },
          });
        },
      },
    );
  };

  const boardGroups = useMemo(() => {
    if (!isBoard || !groupBy) return null;
    const map = new Map<string, typeof children>();
    for (const row of children) {
      const raw = row.props[groupBy];
      const key =
        raw === null || raw === undefined || raw === "" ? "—" : String(raw);
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [children, groupBy, isBoard]);

  const canEdit = canUpdateWiki();

  const tableOrBoard =
    isBoard && boardGroups ? (
      <div className="flex gap-4 overflow-x-auto px-6 py-4">
        {boardGroups.map(([group, rows]) => (
          <div
            key={group}
            className="w-64 shrink-0 rounded-lg border bg-muted/20 p-2"
          >
            <div className="mb-2 px-1 text-xs font-medium text-muted-foreground">
              {group}
            </div>
            <div className="space-y-2">
              {rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className="w-full rounded-md border bg-background px-2 py-1.5 text-left text-sm hover:bg-muted/50"
                  onClick={() =>
                    navigate({
                      to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
                      params: { workspaceId, pageId: row.id },
                    })
                  }
                >
                  {row.title || t("wiki:untitled")}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="px-6 py-4">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b bg-muted/30 text-left">
                <th className="px-3 py-2 font-medium">{t("wiki:untitled")}</th>
                {columns
                  .filter((c) => c.id !== "title")
                  .map((col) => (
                    <th key={col.id} className="px-3 py-2 font-medium">
                      {col.name ?? col.id}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {children.map((row) => (
                <tr
                  key={row.id}
                  className="border-b last:border-0 hover:bg-muted/20"
                >
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      onClick={() =>
                        navigate({
                          to: "/dashboard/workspace/$workspaceId/wiki/$pageId",
                          params: { workspaceId, pageId: row.id },
                        })
                      }
                    >
                      {row.title || t("wiki:untitled")}
                    </button>
                  </td>
                  {columns
                    .filter((c) => c.id !== "title")
                    .map((col) => {
                      const value = row.props[col.id];
                      const display =
                        value === null || value === undefined
                          ? ""
                          : Array.isArray(value)
                            ? value.join(", ")
                            : String(value);
                      return (
                        <td
                          key={col.id}
                          className="px-3 py-2 text-muted-foreground"
                        >
                          {canEdit && col.type !== "formula" ? (
                            <Input
                              className="h-7 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                              defaultValue={display}
                              onBlur={(event) => {
                                updateMeta.mutate({
                                  pageId: row.id,
                                  input: {
                                    props: {
                                      ...row.props,
                                      [col.id]: event.target.value,
                                    },
                                  },
                                });
                              }}
                            />
                          ) : (
                            display
                          )}
                        </td>
                      );
                    })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canCreateWiki() ? (
          <div className={cn("mt-3 flex gap-2")}>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t("wiki:untitled")}
              className="max-w-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter") addRow();
              }}
            />
            <Button size="sm" variant="outline" onClick={addRow}>
              <Plus className="h-3.5 w-3.5" />
              {t("wiki:newPage")}
            </Button>
          </div>
        ) : null}
      </div>
    );

  return (
    <div className="w-full pb-8">
      <WikiPageHead workspaceId={workspaceId} page={page} canEdit={canEdit} />
      {tableOrBoard}
    </div>
  );
}
