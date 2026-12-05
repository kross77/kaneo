#!/bin/sh
set -eu

if [ "${LABIBLE_AUTH:-}" != "true" ] && [ "${LABIBLE_AUTH:-}" != "1" ]; then
  exec /usr/local/bin/kaneo-entrypoint.sh
fi

/usr/local/bin/kaneo-entrypoint.sh &
kaneo_pid=$!
node /opt/labible/oidc-proxy.mjs &
proxy_pid=$!

terminate() {
  kill "$kaneo_pid" "$proxy_pid" 2>/dev/null || true
  wait "$kaneo_pid" 2>/dev/null || true
  wait "$proxy_pid" 2>/dev/null || true
}

trap terminate INT TERM

while kill -0 "$kaneo_pid" 2>/dev/null && kill -0 "$proxy_pid" 2>/dev/null; do
  sleep 2
done

terminate
exit 1
