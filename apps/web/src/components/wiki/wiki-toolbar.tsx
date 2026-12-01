import { Download, Heart, Share2, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateWikiShare,
  useExportWikiPage,
  useImportWikiMarkdown,
  useToggleWikiFavorite,
  useTrashWikiPage,
} from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiFavorites from "@/hooks/queries/wiki/use-wiki-favorites";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { resolveApiBaseUrl } from "@kaneo/libs";
import { toast } from "@/lib/toast";
import type { WikiPage } from "@/types/wiki";

type WikiToolbarProps = {
  workspaceId: string;
  page: WikiPage;
};

export default function WikiToolbar({ workspaceId, page }: WikiToolbarProps) {
  const { t } = useTranslation();
  const { canUpdateWiki, canDeleteWiki, canCreateWiki } =
    useWorkspacePermission();
  const { data: favorites = [] } = useWikiFavorites(workspaceId);
  const toggleFavorite = useToggleWikiFavorite(workspaceId);
  const createShare = useCreateWikiShare(workspaceId, page.id);
  const exportPage = useExportWikiPage();
  const importMarkdown = useImportWikiMarkdown(workspaceId);
  const trashPage = useTrashWikiPage(workspaceId);

  const isFavorite = useMemo(
    () => favorites.some((f) => f.id === page.id),
    [favorites, page.id],
  );

  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState("");
  const [importBody, setImportBody] = useState("");

  const onShare = () => {
    createShare.mutate(undefined, {
      onSuccess: (share) => {
        const apiBase = resolveApiBaseUrl(import.meta.env.VITE_API_URL).replace(
          /\/api$/,
          "",
        );
        const url = `${apiBase}/api/wiki/public/${share.token}`;
        void navigator.clipboard.writeText(url);
        toast.success(t("wiki:linkCopied"));
      },
    });
  };

  const onExport = () => {
    exportPage.mutate(page.id, {
      onSuccess: ({ markdown }) => {
        const blob = new Blob([markdown], { type: "text/markdown" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = `${page.title || "wiki"}.md`;
        a.click();
        URL.revokeObjectURL(href);
      },
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2">
      <Button
        size="xs"
        variant={isFavorite ? "secondary" : "ghost"}
        onClick={() =>
          toggleFavorite.mutate({ pageId: page.id, favorited: isFavorite })
        }
      >
        <Heart className="h-3.5 w-3.5" />
        {t("wiki:favorites")}
      </Button>
      {canUpdateWiki() ? (
        <Button size="xs" variant="ghost" onClick={onShare}>
          <Share2 className="h-3.5 w-3.5" />
          {t("wiki:share")}
        </Button>
      ) : null}
      <Button size="xs" variant="ghost" onClick={onExport}>
        <Download className="h-3.5 w-3.5" />
        {t("wiki:export")}
      </Button>
      {canCreateWiki() ? (
        <Button size="xs" variant="ghost" onClick={() => setImportOpen(true)}>
          <Upload className="h-3.5 w-3.5" />
          {t("wiki:import")}
        </Button>
      ) : null}
      {canDeleteWiki() ? (
        <Button
          size="xs"
          variant="ghost"
          className="text-destructive"
          onClick={() => trashPage.mutate(page.id)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t("wiki:trash")}
        </Button>
      ) : null}

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogPopup className="max-w-md">
          <DialogTitle>{t("wiki:import")}</DialogTitle>
          <div className="space-y-3 pt-2">
            <Input
              value={importTitle}
              onChange={(e) => setImportTitle(e.target.value)}
              placeholder={t("wiki:untitled")}
            />
            <Textarea
              value={importBody}
              onChange={(e) => setImportBody(e.target.value)}
              placeholder={t("wiki:markdownPlaceholder")}
              rows={8}
            />
            <Button
              disabled={!importTitle.trim() || !importBody.trim()}
              onClick={() =>
                importMarkdown.mutate(
                  {
                    title: importTitle.trim(),
                    markdown: importBody,
                    parentId: page.id,
                  },
                  {
                    onSuccess: () => {
                      setImportOpen(false);
                      setImportTitle("");
                      setImportBody("");
                    },
                  },
                )
              }
            >
              {t("wiki:import")}
            </Button>
          </div>
        </DialogPopup>
      </Dialog>
    </div>
  );
}
