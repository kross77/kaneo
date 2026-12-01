import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/components/providers/auth-provider/hooks/use-auth";
import PageTitle from "@/components/page-title";
import { cn } from "@/lib/cn";
import SaltApp from "@/wiki-salt/App";
import {
  setWikiSaltProject,
  setWikiSaltUser,
  setWikiSaltWorkspace,
} from "@/wiki-salt/api";
// Same order as salt/web/src/main.tsx. Without BlockNote's sheet the
// formatting menu has no layout: items run together and the selection tick
// stretches across the bar.
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import "@/wiki-salt/styles.css";

type WikiSaltHostProps = {
  workspaceId: string;
  /** Omit for the shared workspace wiki. Set to keep this tree inside one project. */
  projectId?: string;
  pageId?: string;
};

/**
 * Embeds the full Salt frontend inside Kaneo wiki routes.
 * Auth + workspace come from Kaneo; Salt UI talks through wiki-salt/api.ts.
 */
export default function WikiSaltHost({
  workspaceId,
  projectId,
  pageId,
}: WikiSaltHostProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Salt loads its tree from a child effect, which runs before this host's
  // effect. Set the scope during render so that first request is already
  // the shared wiki or this project, not whichever was open before.
  setWikiSaltWorkspace(workspaceId);
  setWikiSaltProject(projectId ?? null);

  useEffect(() => {
    if (!user) {
      setWikiSaltUser(null);
      return;
    }
    setWikiSaltUser({
      id: user.id,
      name: user.name || user.email || "User",
      email: user.email || "",
      color: "#6b7280",
      avatar: "",
      isAdmin: false,
    });
  }, [user]);

  useEffect(() => {
    const onNavigate = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (!id) return;
      void navigate({
        to: projectId
          ? "/dashboard/workspace/$workspaceId/project/$projectId/wiki/$pageId"
          : "/dashboard/workspace/$workspaceId/wiki/$pageId",
        params: projectId
          ? { workspaceId, projectId, pageId: id }
          : { workspaceId, pageId: id },
      });
    };
    window.addEventListener("salt:navigate", onNavigate);
    window.addEventListener("kaneo:wiki-navigate", onNavigate);
    return () => {
      window.removeEventListener("salt:navigate", onNavigate);
      window.removeEventListener("kaneo:wiki-navigate", onNavigate);
    };
  }, [navigate, projectId, workspaceId]);

  if (!user) return null;

  return (
    <div
      className={cn(
        "wiki-salt-host overflow-hidden",
        projectId
          ? "h-full min-h-[420px]"
          : "h-[calc(100vh-4rem)] min-h-[480px] rounded-lg border",
      )}
    >
      <PageTitle title="Wiki" />
      <SaltApp
        embedded
        workspaceId={workspaceId}
        projectId={projectId ?? null}
        pageId={pageId ?? null}
        kaneoUser={{
          id: user.id,
          name: user.name || user.email || "User",
          email: user.email || "",
          color: "#6b7280",
          avatar: "",
          isAdmin: false,
        }}
        onNavigatePage={(id) => {
          if (!id) {
            void navigate({
              to: projectId
                ? "/dashboard/workspace/$workspaceId/project/$projectId/wiki"
                : "/dashboard/workspace/$workspaceId/wiki",
              params: projectId ? { workspaceId, projectId } : { workspaceId },
            });
            return;
          }
          void navigate({
            to: projectId
              ? "/dashboard/workspace/$workspaceId/project/$projectId/wiki/$pageId"
              : "/dashboard/workspace/$workspaceId/wiki/$pageId",
            params: projectId
              ? { workspaceId, projectId, pageId: id }
              : { workspaceId, pageId: id },
          });
        }}
      />
    </div>
  );
}
