import assert from "node:assert/strict";
import test from "node:test";
import { publicOrigin } from "../scripts/assets.mjs";
import {
  containerEnv,
  fingerprint,
  missingSettings,
} from "../src/container-env.mjs";
import { containerRequest } from "../src/container-request.mjs";
import { routeFor } from "../src/routing.mjs";

test("routes API and MCP discovery paths to the container", () => {
  assert.equal(routeFor("/api"), "api");
  assert.equal(routeFor("/api/ws/user"), "api");
  assert.equal(routeFor("/.well-known/oauth-authorization-server/api"), "api");
  assert.equal(routeFor("/.well-known/other"), "not-found");
  assert.equal(routeFor("/apiary"), "assets");
  assert.equal(routeFor("/dashboard"), "assets");
});

test("passes string settings to the container on the public origin", () => {
  const env = containerEnv({
    ASSETS: {},
    KANEO_CLIENT_URL: "https://kaneo.example.com/",
    KANEO_API_URL: "https://stale.example.com",
    KANEO_CONTAINER_INSTANCE: "basic",
    DATABASE_URL: "postgresql://db/kaneo",
    AUTH_SECRET: "secret",
    SMTP_HOST: "smtp.example.com",
  });
  assert.deepEqual(env, {
    NODE_ENV: "production",
    TRUSTED_PROXIES: "0.0.0.0/0,::/0",
    KANEO_CLIENT_URL: "https://kaneo.example.com",
    KANEO_API_URL: "https://kaneo.example.com/api",
    DATABASE_URL: "postgresql://db/kaneo",
    AUTH_SECRET: "secret",
    SMTP_HOST: "smtp.example.com",
  });
});

test("reports missing required settings", () => {
  assert.deepEqual(
    missingSettings({ KANEO_CLIENT_URL: "", DATABASE_URL: "x" }),
    ["KANEO_CLIENT_URL", "AUTH_SECRET"],
  );
});

test("fingerprints fit in a container label", async () => {
  const value = await fingerprint(["a"]);
  assert.equal(value.length, 64);
  assert.notEqual(value, await fingerprint(["b"]));
});

test("forwards requests with the Cloudflare client address", async () => {
  const forwarded = containerRequest(
    new Request("https://kaneo.example.com/api/task?x=1", {
      method: "POST",
      body: "{}",
      headers: {
        "cf-connecting-ip": "203.0.113.7",
        "x-forwarded-for": "10.0.0.1",
        "x-kaneo-client-ip": "10.0.0.2",
        cookie: "a=b",
      },
    }),
  );
  assert.equal(forwarded.url, "http://container/api/task?x=1");
  assert.equal(forwarded.method, "POST");
  assert.equal(forwarded.redirect, "manual");
  assert.equal(forwarded.headers.get("x-forwarded-for"), "203.0.113.7");
  assert.equal(forwarded.headers.get("x-forwarded-proto"), "https");
  assert.equal(forwarded.headers.get("x-kaneo-client-ip"), null);
  assert.equal(forwarded.headers.get("cf-connecting-ip"), null);
  assert.equal(forwarded.headers.get("cookie"), "a=b");
  assert.equal(await forwarded.text(), "{}");
});

test("drops forwarded addresses without a Cloudflare client address", () => {
  const forwarded = containerRequest(
    new Request("https://kaneo.example.com/api/health", {
      headers: { "x-forwarded-for": "10.0.0.1" },
    }),
  );
  assert.equal(forwarded.headers.get("x-forwarded-for"), null);
});

test("accepts only an origin as the public URL", () => {
  assert.equal(
    publicOrigin("https://kaneo.example.com/"),
    "https://kaneo.example.com",
  );
  assert.throws(() => publicOrigin("https://kaneo.example.com/app"));
  assert.throws(() => publicOrigin(""));
});
