const WORKER_ONLY = new Set([
  "KANEO_CONTAINER_INSTANCE",
  "KANEO_CONTAINER_KEEP_ALIVE",
]);

export function missingSettings(env) {
  return ["KANEO_CLIENT_URL", "DATABASE_URL", "AUTH_SECRET"].filter(
    (name) => typeof env[name] !== "string" || !env[name].trim(),
  );
}

export function containerEnv(env) {
  const result = {
    NODE_ENV: "production",
    // Only the Worker can reach the container, and it overwrites X-Forwarded-For.
    TRUSTED_PROXIES: "0.0.0.0/0,::/0",
  };
  for (const [name, value] of Object.entries(env)) {
    if (typeof value === "string" && !WORKER_ONLY.has(name)) {
      result[name] = value;
    }
  }
  const clientUrl = env.KANEO_CLIENT_URL.trim().replace(/\/+$/, "");
  result.KANEO_CLIENT_URL = clientUrl;
  result.KANEO_API_URL = `${clientUrl}/api`;
  return result;
}

export async function fingerprint(parts) {
  const bytes = new TextEncoder().encode(JSON.stringify(parts));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
