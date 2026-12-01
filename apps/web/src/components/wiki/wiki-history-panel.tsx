import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRestoreWikiRevision } from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiBacklinks from "@/hooks/queries/wiki/use-wiki-backlinks";
import useWikiRevisions from "@/hooks/queries/wiki/use-wiki-revisions";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";

type WikiHistoryPanelProps = {
  workspaceId: string;
  pageId: string;
  className?: string;
};

export default function WikiHistoryPanel({
  workspaceId,
  pageId,
  className,
}: WikiHistoryPanelProps) {
  const { t } = useTranslation();
  const { data: revisions = [] } = useWikiRevisions(workspaceId, pageId);
  const { data: backlinks = [] } = useWikiBacklinks(workspaceId, pageId);
  const restoreRevision = useRestoreWikiRevision(workspaceId, pageId);
  const { canUpdateWiki } = useWorkspacePermission();

  return (
    <div className={cn("flex h-full flex-col", className)}>
      <div className="border-b px-3 py-2 text-sm font-medium">
        {t("wiki:history")}
      </div>
      <ScrollArea className="flex-1 p-3">
        {revisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("wiki:noRevisions")}
          </p>
        ) : (
          <ul className="space-y-2">
            {revisions.map((revision) => (
              <li
                key={revision.id}
                className="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{revision.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {revision.authorName} ·{" "}
                    {new Date(revision.createdAt).toLocaleString()}
                  </div>
                </div>
                {canUpdateWiki() ? (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => restoreRevision.mutate(revision.id)}
                  >
                    {t("wiki:restore")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
      <div className="border-t px-3 py-2 text-sm font-medium">
        {t("wiki:backlinks")}
      </div>
      <ScrollArea className="max-h-40 p-3">
        {backlinks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("wiki:noBacklinks")}
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {backlinks.map((link) => (
              <li key={link.id} className="truncate">
                {link.title || t("wiki:untitled")}
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </div>
  );
}
