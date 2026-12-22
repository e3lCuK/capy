#!/usr/bin/env bash
# Delegates to staging-only installer. See CAPY_CI_CD.md for production cutover.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
exec bash "$ROOT/install-staging.sh" "$@"