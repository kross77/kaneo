import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") {
      return {
        url: "data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }",
        shortCircuit: true,
      };
    }
    return next(specifier, context);
  },
});

const { KaneoApi } = await import("../src/kaneo-api.mjs");

function fakeContainer() {
  return {
    images: { api: "image-1" },
    running: false,
    starts: [],
    start(options) {
      this.running = true;
      this.starts.push(options);
      this.done = new Promise((resolve) => {
        this.exit = resolve;
      });
    },
    async inspect() {
      return this.running ? { labels: this.starts.at(-1).labels } : null;
    },
    signal() {
      this.running = false;
      this.exit();
    },
    monitor() {
      return this.done;
    },
    async setInactivityTimeout() {},
    getTcpPort() {
      return { fetch: async () => new Response("ok") };
    },
  };
}

function createApi(container, env) {
  const ctx = {
    container,
    waitUntil() {},
    blockConcurrencyWhile: (fn) => fn(),
  };
  return new KaneoApi(ctx, env);
}

const env = {
  KANEO_CLIENT_URL: "https://kaneo.example.com",
  DATABASE_URL: "postgresql://db/kaneo",
  AUTH_SECRET: "secret",
};
const request = () => new Request("https://kaneo.example.com/api/health");

test("starts one container for concurrent requests", async () => {
  const container = fakeContainer();
  const api = createApi(container, env);
  const responses = await Promise.all([
    api.fetch(request()),
    api.fetch(request()),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status),
    [200, 200],
  );
  assert.equal(container.starts.length, 1);
  assert.equal(container.starts[0].enableInternet, true);
});

test("restarts a running container only when its settings change", async () => {
  const container = fakeContainer();
  await createApi(container, env).fetch(request());
  await createApi(container, env).fetch(request());
  assert.equal(container.starts.length, 1);

  await createApi(container, { ...env, SMTP_HOST: "smtp" }).fetch(request());
  assert.equal(container.starts.length, 2);
  assert.equal(container.starts[1].env.SMTP_HOST, "smtp");
});

test("refuses to start without required settings", async (t) => {
  t.mock.method(console, "error", () => {});
  const container = fakeContainer();
  const response = await createApi(container, {}).fetch(request());
  assert.equal(response.status, 503);
  assert.equal(container.starts.length, 0);
});
