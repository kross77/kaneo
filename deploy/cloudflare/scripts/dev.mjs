import { prepareAssets } from "./assets.mjs";
import { runWrangler } from "./wrangler.mjs";

const origin = "http://localhost:8787";

prepareAssets(origin)
  .then(() =>
    runWrangler([
      "dev",
      "--port",
      "8787",
      "--var",
      `KANEO_CLIENT_URL:${origin}`,
    ]),
  )
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
