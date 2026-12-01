import { createFileRoute } from "@tanstack/react-router";
import WikiSaltHost from "@/components/wiki/wiki-salt-host";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/wiki/",
)({
  component: WikiIndexRoute,
});

function WikiIndexRoute() {
  const { workspaceId } = Route.useParams();
  return <WikiSaltHost workspaceId={workspaceId} />;
}
