#!/usr/bin/env bash
set -euo pipefail
PORT="${1:?}"
TRIES="${CAPY_HEALTH_RETRIES:-15}"
for _ in $(seq 1 "$TRIES"); do
  if curl -fsS --max-time 5 "http://127.0.0.1:${PORT}/api" | grep -q '"status":"ok"'; then
    exit 0
  fi
  sleep 1
done
exit 1