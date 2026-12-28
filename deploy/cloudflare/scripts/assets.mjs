import { spawnSync } from "node:child_process";
import { cp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const cloudflareDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const repoRoot = path.resolve(cloudflareDir, "../..");

const HEADERS = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  X-XSS-Protection: 0
  Referrer-Policy: strict-origin-when-cross-origin
`;

const PLACEHOLDER =
  /["'`]KANEO_(API_URL|CLIENT_URL|TURNSTILE_SITE_KEY)(\/[-A-Za-z0-9_./]*)?["'`]/;

export function publicOrigin(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("KANEO_PUBLIC_URL must be an absolute http(s) URL");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error(
      "KANEO_PUBLIC_URL must be an http(s) origin without a path",
    );
  }
  return url.origin;
}

export async function prepareAssets(origin) {
  const build = spawnSync("pnpm", ["--filter", "@kaneo/web", "build"], {
    cwd: repoRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_API_URL: `${origin}/api`,
      VITE_CLIENT_URL: origin,
      VITE_TURNSTILE_SITE_KEY: process.env.KANEO_TURNSTILE_SITE_KEY ?? "",
    },
  });
  if (build.status !== 0) throw new Error("Web build failed");

  const target = path.join(cloudflareDir, "dist");
  await rm(target, { recursive: true, force: true });
  await cp(path.join(repoRoot, "apps/web/dist"), target, {
    recursive: true,
    filter: (source) => !source.endsWith(".map"),
  });

  for (const file of await readdir(target, { recursive: true })) {
    if (!file.endsWith(".js")) continue;
    const content = await readFile(path.join(target, file), "utf8");
    if (PLACEHOLDER.test(content)) {
      throw new Error(`Unreplaced Kaneo URL placeholder in ${file}`);
    }
  }
  await writeFile(path.join(target, "_headers"), HEADERS);
}
