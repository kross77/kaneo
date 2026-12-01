import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useCreateWikiComment } from "@/hooks/mutations/wiki/use-wiki-mutations";
import useWikiComments from "@/hooks/queries/wiki/use-wiki-comments";
import { cn } from "@/lib/cn";
import { useWikiShellUi } from "./wiki-shell-ui";

type WikiCommentsPanelProps = {
  workspaceId: string;
  pageId: string;
  className?: string;
};

export default function WikiCommentsPanel({
  workspaceId,
  pageId,
  className,
}: WikiCommentsPanelProps) {
  const { t } = useTranslation();
  const { data: comments = [] } = useWikiComments(workspaceId, pageId);
  const createComment = useCreateWikiComment(workspaceId, pageId);
  const { pendingComment, clearPendingComment } = useWikiShellUi();
  const [body, setBody] = useState("");
  const boxRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => boxRef.current?.focus());
  }, [pageId, pendingComment]);

  const submit = () => {
    const text = body.trim();
    if (!text) return;
    createComment.mutate(
      {
        body: text,
        blockId: pendingComment?.blockId,
        anchor: pendingComment
          ? {
              quote: pendingComment.quote,
              from: pendingComment.from,
              to: pendingComment.to,
            }
          : undefined,
      },
      {
        onSuccess: () => {
          setBody("");
          clearPendingComment();
        },
      },
    );
  };

  return (
    <div className={cn("flex h-full flex-col", className)}>
      <div className="border-b px-3 py-2 text-sm font-medium">
        {t("wiki:comments")}
      </div>
      <ScrollArea className="flex-1 p-3">
        <div className="space-y-3">
          {comments.map((comment) => {
            const quote =
              comment.anchor && typeof comment.anchor.quote === "string"
                ? comment.anchor.quote
                : null;
            return (
              <div
                key={comment.id}
                className={cn(
                  "rounded-md border p-2 text-sm",
                  comment.resolvedAt && "opacity-60",
                )}
              >
                <div className="text-xs text-muted-foreground">
                  {comment.authorName}
                </div>
                {quote ? (
                  <p className="mt-1 border-l-2 border-muted-foreground/40 pl-2 text-xs text-muted-foreground">
                    {quote}
                  </p>
                ) : null}
                <p className="mt-1 whitespace-pre-wrap">{comment.body}</p>
              </div>
            );
          })}
        </div>
      </ScrollArea>
      <div className="space-y-2 border-t p-3">
        {pendingComment ? (
          <div className="flex items-start gap-2 rounded-md bg-muted/60 px-2 py-1.5 text-xs text-muted-foreground">
            <span className="min-w-0 flex-1 line-clamp-3">
              {pendingComment.quote}
            </span>
            <button
              type="button"
              className="shrink-0 text-muted-foreground hover:text-foreground"
              onClick={clearPendingComment}
              aria-label={t("wiki:clearSelection", {
                defaultValue: "Remove selected text",
              })}
            >
              ×
            </button>
          </div>
        ) : null}
        <Textarea
          ref={boxRef}
          value={body}
          rows={3}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("wiki:addComment")}
          className="min-h-16 resize-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            {t("wiki:commentSendHint", { defaultValue: "⌘↵ to send" })}
          </span>
          <Button size="sm" onClick={submit} disabled={!body.trim()}>
            {t("common:actions.send", { defaultValue: "Send" })}
          </Button>
        </div>
      </div>
    </div>
  );
}
