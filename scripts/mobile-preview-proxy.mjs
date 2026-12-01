#!/usr/bin/env node
import http from "node:http";

const WEB = "http://127.0.0.1:5173";
const API = "http://127.0.0.1:1337";
const PORT = Number(process.env.PREVIEW_PROXY_PORT || 8080);

function targetFor(pathname = "/") {
  return pathname.startsWith("/api") ? API : WEB;
}

const server = http.createServer((req, res) => {
  const target = targetFor(req.url);
  const url = new URL(req.url || "/", target);
  const proxyReq = http.request(
    url,
    {
      method: req.method,
      headers: { ...req.headers, host: url.host },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on("error", (error) => {
    res.writeHead(502, { "content-type": "text/plain" });
    res.end(`proxy error: ${error.message}`);
  });

  req.pipe(proxyReq);
});

server.on("upgrade", (req, socket) => {
  const target = targetFor(req.url);
  const url = new URL(req.url || "/", target);
  const proxyReq = http.request({
    protocol: url.protocol,
    hostname: url.hostname,
    port: url.port,
    path: url.pathname + url.search,
    method: req.method,
    headers: { ...req.headers, host: url.host },
  });

  proxyReq.on("upgrade", (proxyRes, proxySocket, proxyHead) => {
    const headerLines = Object.entries(proxyRes.headers)
      .flatMap(([key, value]) =>
        Array.isArray(value)
          ? value.map((item) => `${key}: ${item}`)
          : [`${key}: ${value}`],
      )
      .join("\r\n");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${headerLines}\r\n\r\n`);
    if (proxyHead.length) socket.write(proxyHead);
    proxySocket.pipe(socket);
    socket.pipe(proxySocket);
  });

  proxyReq.on("error", () => socket.destroy());
  proxyReq.end();
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`mobile preview proxy on http://0.0.0.0:${PORT}`);
});
