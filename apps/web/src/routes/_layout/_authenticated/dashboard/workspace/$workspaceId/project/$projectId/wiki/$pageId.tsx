import { createFileRoute } from "@tanstack/react-router";
import ProjectLayout from "@/components/common/project-layout";
import WikiSaltHost from "@/components/wiki/wiki-salt-host";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/project/$projectId/wiki/$pageId",
)({
  component: ProjectWikiPageRoute,
});

function ProjectWikiPageRoute() {
  const { workspaceId, projectId, pageId } = Route.useParams();
  return (
    <ProjectLayout
      workspaceId={workspaceId}
      projectId={projectId}
      activeView="wiki"
    >
      <WikiSaltHost
        workspaceId={workspaceId}
        projectId={projectId}
        pageId={pageId}
      />
    </ProjectLayout>
  );
}
