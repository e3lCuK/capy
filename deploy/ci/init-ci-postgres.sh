#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

if [[ "${GITHUB_ACTIONS:-}" != "true" ]] ||
   [[ "${DATABASE_URL:-}" != "postgresql://capy_ci:capy_ci@127.0.0.1:5432/capy_ci" ]]; then
  echo "Refusing to initialize a non-CI database" >&2
  exit 1
fi

cd "$ROOT"
pnpm --filter @workspace/db run push-force
echo "ci_postgres_init_ok=1"
