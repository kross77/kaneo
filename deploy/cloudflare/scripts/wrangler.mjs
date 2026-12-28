import { spawnSync } from "node:child_process";
import { cloudflareDir } from "./assets.mjs";

const WRANGLER = "wrangler@4.177.0";

export function wrangler(args, { capture = false } = {}) {
  return spawnSync(
    "npx",
    ["--yes", WRANGLER, ...args, "--config", "wrangler.jsonc"],
    {
      cwd: cloudflareDir,
      encoding: "utf8",
      stdio: capture ? "pipe" : "inherit",
      env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    },
  );
}

export function runWrangler(args) {
  const result = wrangler(args);
  if (result.status !== 0) {
    throw new Error(`wrangler ${args[0]} failed`);
  }
}
