import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { prepareAssets, publicOrigin } from "./assets.mjs";
import { runWrangler, wrangler } from "./wrangler.mjs";

function existingSecrets() {
  const result = wrangler(["secret", "list", "--format", "json"], {
    capture: true,
  });
  if (result.status === 0) {
    const start = result.stdout.indexOf("[");
    return new Set(JSON.parse(result.stdout.slice(start)).map((s) => s.name));
  }
  const output = `${result.stdout}${result.stderr}`;
  if (/not found/i.test(output)) return new Set();
  throw new Error(`Could not list Worker secrets:\n${output}`);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const origin = publicOrigin(process.env.KANEO_PUBLIC_URL ?? "");

  const secrets = {};
  if (!dryRun) {
    const existing = existingSecrets();
    if (process.env.KANEO_DATABASE_URL) {
      secrets.DATABASE_URL = process.env.KANEO_DATABASE_URL;
    } else if (!existing.has("DATABASE_URL")) {
      throw new Error(
        "Set KANEO_DATABASE_URL to a PostgreSQL connection string reachable from the internet",
      );
    }
    if (process.env.KANEO_AUTH_SECRET) {
      secrets.AUTH_SECRET = process.env.KANEO_AUTH_SECRET;
    } else if (!existing.has("AUTH_SECRET")) {
      secrets.AUTH_SECRET = randomBytes(32).toString("hex");
    }
  }

  await prepareAssets(origin);

  const args = [
    "deploy",
    "--keep-vars",
    "--var",
    `KANEO_CLIENT_URL:${origin}`,
    "--no-autoconfig",
  ];
  const { hostname } = new URL(origin);
  if (!hostname.endsWith(".workers.dev")) args.push("--domain", hostname);
  if (dryRun) args.push("--dry-run", "--outdir", ".wrangler/dry-run");

  const dir = await mkdtemp(path.join(tmpdir(), "kaneo-cloudflare-"));
  try {
    if (Object.keys(secrets).length > 0) {
      const file = path.join(dir, "secrets.json");
      await writeFile(file, JSON.stringify(secrets), { mode: 0o600 });
      args.push("--secrets-file", file);
    }
    runWrangler(args);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
