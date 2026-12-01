import { createFileRoute } from "@tanstack/react-router";
import ProjectLayout from "@/components/common/project-layout";
import WikiSaltHost from "@/components/wiki/wiki-salt-host";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/project/$projectId/wiki/",
)({
  component: ProjectWikiIndexRoute,
});

function ProjectWikiIndexRoute() {
  const { workspaceId, projectId } = Route.useParams();
  return (
    <ProjectLayout
      workspaceId={workspaceId}
      projectId={projectId}
      activeView="wiki"
    >
      <WikiSaltHost workspaceId={workspaceId} projectId={projectId} />
    </ProjectLayout>
  );
}
