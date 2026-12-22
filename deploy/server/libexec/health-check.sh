#!/usr/bin/env bash
set -euo pipefail
PORT="${1:?}"
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api" | grep -q '"status":"ok"'; then
    exit 0
  fi
  sleep 1
done
exit 1