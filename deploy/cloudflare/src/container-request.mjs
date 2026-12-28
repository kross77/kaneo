export function containerRequest(request) {
  const url = new URL(request.url);
  const proto = url.protocol.slice(0, -1);
  url.protocol = "http:";
  url.host = "container";

  const headers = new Headers(request.headers);
  const clientIp = headers.get("cf-connecting-ip");
  headers.delete("host");
  headers.delete("cf-connecting-ip");
  headers.delete("x-kaneo-client-ip");
  headers.delete("x-forwarded-for");
  headers.delete("x-real-ip");
  if (clientIp) {
    headers.set("x-forwarded-for", clientIp);
    headers.set("x-real-ip", clientIp);
  }
  headers.set("x-forwarded-proto", proto);

  return new Request(url, {
    method: request.method,
    headers,
    body: request.body,
    redirect: "manual",
    duplex: "half",
  });
}
