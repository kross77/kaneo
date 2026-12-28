import { DurableObject } from "cloudflare:workers";
import {
  containerEnv,
  fingerprint,
  missingSettings,
} from "./container-env.mjs";
import { containerRequest } from "./container-request.mjs";

const PORT = 1337;
const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000;
const STARTUP_TIMEOUT_MS = 120 * 1000;
const SHUTDOWN_TIMEOUT_MS = 20 * 1000;
const SIGTERM = 15;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function unavailable(message) {
  return Response.json(
    { message },
    { status: 503, headers: { "Retry-After": "10" } },
  );
}

export class KaneoApi extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.starting = undefined;
    this.ready = false;
    this.exited = undefined;
    if (ctx.container?.running) {
      void ctx.blockConcurrencyWhile(() =>
        ctx.container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS),
      );
      this.watchExit();
    }
  }

  async fetch(request) {
    const missing = missingSettings(this.env);
    if (missing.length > 0) {
      console.error(
        JSON.stringify({ event: "kaneo_api_unconfigured", missing }),
      );
      return unavailable("Kaneo API is not configured");
    }

    try {
      await this.ensureReady();
      return await this.ctx.container
        .getTcpPort(PORT)
        .fetch(containerRequest(request));
    } catch (error) {
      this.ready = false;
      console.error(
        JSON.stringify({
          event: "kaneo_api_unavailable",
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return unavailable("Kaneo API is unavailable");
    }
  }

  ensureReady() {
    if (this.ready && this.ctx.container.running) return Promise.resolve();
    this.starting ??= this.startAndWait().finally(() => {
      this.starting = undefined;
    });
    this.ctx.waitUntil(this.starting.catch(() => {}));
    return this.starting;
  }

  async startAndWait() {
    const container = this.ctx.container;
    const image = container.images.api;
    const instance = this.env.KANEO_CONTAINER_INSTANCE || "basic";
    const env = containerEnv(this.env);
    const config = await fingerprint([
      image,
      instance,
      Object.entries(env).sort(([a], [b]) => a.localeCompare(b)),
    ]);

    if (container.running) {
      const current = await container.inspect();
      const running = current?.labels?.config;
      if (running && running !== config) await this.stop();
    }

    if (!container.running) {
      container.start({
        image,
        instance,
        enableInternet: true,
        env,
        labels: { config },
      });
    }
    this.watchExit();
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    const port = container.getTcpPort(PORT);
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (!container.running) throw new Error("API container exited");
      try {
        const response = await port.fetch("http://container/api/health", {
          signal: AbortSignal.timeout(2_000),
        });
        await response.body?.cancel();
        if (response.ok) {
          this.ready = true;
          return;
        }
      } catch {
        // The API listens only after its startup migrations finish.
      }
      await wait(500);
    }
    throw new Error("API container did not become ready");
  }

  async stop() {
    const container = this.ctx.container;
    this.watchExit();
    container.signal(SIGTERM);
    const deadline = Date.now() + SHUTDOWN_TIMEOUT_MS;
    while (container.running && Date.now() < deadline) await wait(250);
    if (container.running) await container.destroy();
    await this.exited;
  }

  watchExit() {
    if (this.exited) return;
    this.exited = this.ctx.container
      .monitor()
      .catch((error) => {
        console.error(
          JSON.stringify({
            event: "kaneo_api_exited",
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      })
      .finally(() => {
        this.ready = false;
        this.exited = undefined;
      });
    this.ctx.waitUntil(this.exited);
  }
}
