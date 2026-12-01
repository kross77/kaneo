import { createFileRoute } from "@tanstack/react-router";
import WikiSaltHost from "@/components/wiki/wiki-salt-host";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/wiki/$pageId",
)({
  component: WikiPageRoute,
});

function WikiPageRoute() {
  const { workspaceId, pageId } = Route.useParams();
  return <WikiSaltHost workspaceId={workspaceId} pageId={pageId} />;
}
