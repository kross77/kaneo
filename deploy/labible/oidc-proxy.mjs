import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createServer, request as httpRequest } from "node:http";
import { pathToFileURL } from "node:url";
import { handleSentryWebhook } from "./sentry-webhook.mjs";

export const OIDC_PREFIX = "/labible-oidc";
const CODE_TTL_MS = 60_000;
const TOKEN_TTL_SECONDS = 300;

export function labibleAuthEnabled(env = process.env) {
  const value = (env.LABIBLE_AUTH ?? "").trim().toLowerCase();
  return value === "true" || value === "1";
}

function required(env, name) {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required when LABIBLE_AUTH is enabled`);
  }
  return value;
}

function sign(secret, body) {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

function signaturesMatch(actual, expected) {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function encodePayload(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${body}.${sign(secret, body)}`;
}

function decodePayload(token, secret) {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  if (!body || !signature || !signaturesMatch(signature, sign(secret, body))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function verifyAuthSession(token, secret, now = Date.now()) {
  const payload = decodePayload(token, secret);
  if (
    !payload ||
    typeof payload.sub !== "string" ||
    typeof payload.exp !== "number"
  ) {
    return null;
  }
  if (payload.exp <= now) return null;
  const email = payload.sub.trim().toLowerCase();
  if (!email.includes("@")) return null;
  return email;
}

export function emailFromCookieHeader(cookieHeader, secret, now = Date.now()) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith("auth_session=")) continue;
    let raw = trimmed.slice("auth_session=".length);
    try {
      raw = decodeURIComponent(raw);
    } catch {
      return null;
    }
    return verifyAuthSession(raw, secret, now);
  }
  return null;
}

function pkceS256(verifier) {
  return createHash("sha256").update(verifier).digest("base64url");
}

function publicOrigin(env) {
  return required(env, "KANEO_CLIENT_URL").replace(/\/$/, "");
}

function callbackUrl(env) {
  return `${publicOrigin(env)}/api/auth/oauth2/callback/custom`;
}

function authBase(env) {
  return (env.AUTH_BASE_URL || "https://auth.labible.cloud").replace(/\/$/, "");
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function readFormBody(req) {
  const raw = await readBody(req);
  const type = String(req.headers["content-type"] || "");
  if (type.includes("application/json")) {
    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

function basicClientSecret(header) {
  if (!header?.startsWith("Basic ")) return "";
  try {
    const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    if (separator === -1) return "";
    return decodeURIComponent(decoded.slice(separator + 1));
  } catch {
    return "";
  }
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function redirect(res, location) {
  res.writeHead(302, { location, "cache-control": "no-store" });
  res.end();
}

function idToken(claims) {
  const header = Buffer.from(
    JSON.stringify({ alg: "none", typ: "JWT" }),
  ).toString("base64url");
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${header}.${body}.`;
}

export function createOidcHandler(env, deps) {
  const sessionSecret = required(env, "AUTH_SESSION_SECRET");
  const clientId = required(env, "CUSTOM_OAUTH_CLIENT_ID");
  const clientSecret = required(env, "CUSTOM_OAUTH_CLIENT_SECRET");
  const project = (env.LABIBLE_AUTH_PROJECT || "tasks").trim();
  const now = deps.now ?? (() => Date.now());

  async function authorize(req, res, url) {
    const redirectUri = url.searchParams.get("redirect_uri") || "";
    const requestClient = url.searchParams.get("client_id") || "";
    const challenge = url.searchParams.get("code_challenge") || "";
    const method = url.searchParams.get("code_challenge_method") || "";
    const state = url.searchParams.get("state") || "";
    if (
      requestClient !== clientId ||
      redirectUri !== callbackUrl(env) ||
      method !== "S256" ||
      !challenge
    ) {
      json(res, 400, { error: "invalid_request" });
      return;
    }

    const email = emailFromCookieHeader(
      req.headers.cookie,
      sessionSecret,
      now(),
    );
    const returnUrl = `${publicOrigin(env)}${OIDC_PREFIX}/authorize?${url.searchParams.toString()}`;
    if (!email) {
      const login = new URL("/google", authBase(env));
      login.searchParams.set("returnUrl", returnUrl);
      redirect(res, login.toString());
      return;
    }

    const allowed = await deps.checkAccess(email, project);
    if (!allowed) {
      const denied = new URL("/denied", authBase(env));
      denied.searchParams.set("project", project);
      redirect(res, denied.toString());
      return;
    }

    const code = encodePayload(
      {
        email,
        name: email.split("@")[0],
        challenge,
        redirectUri,
        nonce: url.searchParams.get("nonce") || "",
        exp: now() + CODE_TTL_MS,
      },
      clientSecret,
    );
    const next = new URL(redirectUri);
    next.searchParams.set("code", code);
    if (state) next.searchParams.set("state", state);
    redirect(res, next.toString());
  }

  async function token(req, res) {
    const body = await readFormBody(req);
    const secret =
      body.client_secret || basicClientSecret(req.headers.authorization);
    if (body.client_id !== clientId || secret !== clientSecret) {
      json(res, 401, { error: "invalid_client" });
      return;
    }
    if (
      body.grant_type !== "authorization_code" ||
      body.redirect_uri !== callbackUrl(env)
    ) {
      json(res, 400, { error: "invalid_grant" });
      return;
    }
    const payload = decodePayload(body.code, clientSecret);
    if (
      !payload ||
      payload.exp <= now() ||
      payload.redirectUri !== body.redirect_uri ||
      !body.code_verifier ||
      pkceS256(body.code_verifier) !== payload.challenge
    ) {
      json(res, 400, { error: "invalid_grant" });
      return;
    }

    const issuedAt = Math.floor(now() / 1000);
    const claims = {
      sub: payload.email,
      email: payload.email,
      email_verified: true,
      name: payload.name,
      preferred_username: payload.name,
      iss: publicOrigin(env),
      aud: clientId,
      iat: issuedAt,
      exp: issuedAt + TOKEN_TTL_SECONDS,
      ...(payload.nonce ? { nonce: payload.nonce } : {}),
    };
    json(res, 200, {
      access_token: encodePayload(
        {
          email: payload.email,
          name: payload.name,
          exp: now() + TOKEN_TTL_SECONDS * 1000,
        },
        clientSecret,
      ),
      token_type: "Bearer",
      expires_in: TOKEN_TTL_SECONDS,
      id_token: idToken(claims),
    });
  }

  function userinfo(req, res) {
    const header = req.headers.authorization || "";
    const tokenValue = header.startsWith("Bearer ") ? header.slice(7) : "";
    const payload = decodePayload(tokenValue, clientSecret);
    if (!payload || payload.exp <= now() || !payload.email) {
      json(res, 401, { error: "invalid_token" });
      return;
    }
    json(res, 200, {
      sub: payload.email,
      email: payload.email,
      email_verified: true,
      name: payload.name,
      preferred_username: payload.name,
    });
  }

  return async function handle(req, res, url) {
    if (url.pathname === `${OIDC_PREFIX}/authorize` && req.method === "GET") {
      await authorize(req, res, url);
      return true;
    }
    if (url.pathname === `${OIDC_PREFIX}/token` && req.method === "POST") {
      await token(req, res);
      return true;
    }
    if (url.pathname === `${OIDC_PREFIX}/userinfo` && req.method === "GET") {
      userinfo(req, res);
      return true;
    }
    if (url.pathname.startsWith(`${OIDC_PREFIX}/`)) {
      json(res, 404, { error: "not_found" });
      return true;
    }
    return false;
  };
}

function proxyRequest(req, res, upstreamPort) {
  const proxy = httpRequest(
    {
      hostname: "127.0.0.1",
      port: upstreamPort,
      method: req.method,
      path: req.url,
      headers: req.headers,
    },
    (upstream) => {
      res.writeHead(upstream.statusCode || 502, upstream.headers);
      upstream.pipe(res);
    },
  );
  proxy.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "upstream_unavailable" }));
    } else {
      res.destroy();
    }
  });
  req.pipe(proxy);
}

export function startProxy(env = process.env) {
  if (!labibleAuthEnabled(env)) {
    throw new Error("LABIBLE_AUTH is not enabled");
  }
  const port = Number(env.LABIBLE_PROXY_PORT || env.PORT || 8080);
  const upstreamPort = Number(env.KANEO_UPSTREAM_PORT || 5173);
  const handle = createOidcHandler(env, {
    checkAccess: async (email, project) => {
      const endpoint = new URL("/api/access/check", authBase(env));
      endpoint.searchParams.set("email", email);
      endpoint.searchParams.set("project", project);
      const response = await fetch(endpoint);
      if (!response.ok) return false;
      const body = await response.json();
      return body.allowed === true;
    },
  });

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", publicOrigin(env));
    try {
      if (await handleSentryWebhook(req, res, url, env)) return;
      const handled = await handle(req, res, url);
      if (!handled) proxyRequest(req, res, upstreamPort);
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "oidc_error" }));
      }
      console.error("labible oidc proxy failed");
    }
  });

  server.on("upgrade", (req, socket, head) => {
    const proxy = httpRequest({
      hostname: "127.0.0.1",
      port: upstreamPort,
      method: req.method,
      path: req.url,
      headers: req.headers,
    });
    proxy.on("upgrade", (upstream, proxySocket, proxyHead) => {
      const headers = Object.entries(upstream.headers).flatMap(
        ([key, value]) => {
          const values = Array.isArray(value) ? value : [value ?? ""];
          return values.map((item) => `${key}: ${item}`);
        },
      );
      socket.write(
        `HTTP/1.1 ${upstream.statusCode} ${upstream.statusMessage}\r\n${headers.join("\r\n")}\r\n\r\n`,
      );
      if (proxyHead.length) socket.write(proxyHead);
      proxySocket.pipe(socket);
      socket.pipe(proxySocket);
    });
    proxy.on("error", () => socket.destroy());
    if (head.length) proxy.end(head);
    else req.pipe(proxy);
  });

  // Bind IPv6 dual-stack so `fly proxy` (6PN) can reach us; IPv4-only
  // 0.0.0.0 accepts the public edge but resets over fdaa:*.
  server.listen(port, "::");
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  startProxy();
}
