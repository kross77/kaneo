const WELL_KNOWN_API_PATHS = new Set([
  "/.well-known/oauth-protected-resource/api/mcp",
  "/.well-known/oauth-authorization-server/api",
]);

export function routeFor(pathname) {
  if (pathname === "/api" || pathname.startsWith("/api/")) return "api";
  if (WELL_KNOWN_API_PATHS.has(pathname)) return "api";
  if (pathname.startsWith("/.well-known/")) return "not-found";
  return "assets";
}
