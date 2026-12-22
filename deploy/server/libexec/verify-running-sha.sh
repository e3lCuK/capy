#!/usr/bin/env bash
# Verify live process build metadata (not only current symlink).
set -euo pipefail
PORT="${1:?}"
EXPECTED_SHA="${2:?}"

if ! printf '%s' "$EXPECTED_SHA" | grep -Eq '^[a-f0-9]{40}$'; then
  echo "capy-deploy: invalid expected git_sha" >&2
  exit 2
fi

BODY="$(curl -fsS --max-time 8 "http://127.0.0.1:${PORT}/api/version")"
ACTUAL="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('git_sha_full',''))" <<<"$BODY")"
if [[ "$ACTUAL" != "$EXPECTED_SHA" ]]; then
  echo "capy-deploy: running git_sha_full mismatch (expected=${EXPECTED_SHA} actual=${ACTUAL})" >&2
  exit 1
fi
echo "capy-deploy: running_sha_ok git_sha=${EXPECTED_SHA}" >&2