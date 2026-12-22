#!/usr/bin/env bash
set -euo pipefail
PORT="${1:?}"
EXPECTED_SHA="${2:-}"
TRIES="${CAPY_HEALTH_RETRIES:-15}"
for _ in $(seq 1 "$TRIES"); do
  if curl -fsS --max-time 5 "http://127.0.0.1:${PORT}/api" | grep -q '"status":"ok"'; then
    if [[ -n "$EXPECTED_SHA" ]]; then
      LIB="$(cd "$(dirname "$0")/.." && pwd)"
      "$LIB/libexec/verify-running-sha.sh" "$PORT" "$EXPECTED_SHA"
    fi
    exit 0
  fi
  sleep 1
done
exit 1