#!/usr/bin/env bash
# Verify the bundled API boots without workspace node_modules (needs DATABASE_URL).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ARTIFACT_DIR="${1:-$ROOT/capy-artifact}"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required for isolated API verification" >&2
  exit 1
fi

bash "$(dirname "$0")/init-ci-postgres.sh"

RUN_DIR="$(mktemp -d)"
trap 'rm -rf "$RUN_DIR"' EXIT

tar -xf "$ARTIFACT_DIR/capy-release.tar" -C "$RUN_DIR"

API_DIR="$RUN_DIR/artifacts/api-server/dist"
if [[ ! -f "$API_DIR/index.mjs" ]]; then
  echo "missing bundled API entry" >&2
  exit 1
fi

if [[ -d "$ROOT/node_modules" ]]; then
  export NODE_PATH=""
  unset NPM_CONFIG_PREFIX || true
fi

PORT="${VERIFY_API_PORT:-31999}"
export NODE_ENV=production
export PORT
export SESSION_SECRET="${SESSION_SECRET:-0123456789abcdef0123456789abcdef}"
export ENABLE_ECONOMY_V3_ROOTS="${ENABLE_ECONOMY_V3_ROOTS:-false}"

cd "$API_DIR"
node --enable-source-maps ./index.mjs &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; rm -rf "$RUN_DIR"' EXIT

for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:${PORT}/api" | grep -q '"status":"ok"'; then
  echo "isolated_api_ok=1"
    exit 0
  fi
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "API process exited early" >&2
    exit 1
  fi
  sleep 1
done

echo "API health check timed out" >&2
exit 1