import { routeFor } from "./routing.mjs";

export { KaneoApi } from "./kaneo-api.mjs";

// One API instance keeps in-memory WebSocket delivery and scheduled jobs coherent.
function api(env) {
  return env.KANEO_API.getByName("kaneo");
}

export default {
  async fetch(request, env) {
    const route = routeFor(new URL(request.url).pathname);
    if (route === "api") return api(env).fetch(request);
    if (route === "not-found")
      return new Response("Not Found", { status: 404 });
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller, env) {
    if (env.KANEO_CONTAINER_KEEP_ALIVE !== "true" || !env.KANEO_CLIENT_URL) {
      return;
    }
    const response = await api(env).fetch(
      new Request(new URL("/api/health", env.KANEO_CLIENT_URL)),
    );
    await response.body?.cancel();
    if (!response.ok) {
      throw new Error(`Kaneo API health check failed with ${response.status}`);
    }
  },
};
