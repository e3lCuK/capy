#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL required" >&2
  exit 1
fi
pnpm --filter @workspace/capy-deploy exec node "$ROOT/deploy/ci/init-ci-postgres.mjs"