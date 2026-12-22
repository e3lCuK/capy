#!/usr/bin/env bash
set -euo pipefail

RELEASE_DIR="${1:?}"
EXPECTED_SHA="${2:?}"

case "$RELEASE_DIR" in
  /var/lib/capy/releases/staging/[a-f0-9][a-f0-9]*) ;;
  *)
    echo "capy-deploy: invalid release path" >&2
    exit 2
    ;;
esac

if [[ "$EXPECTED_SHA" != "${RELEASE_DIR##*/}" ]]; then
  echo "capy-deploy: release dir / expected SHA mismatch" >&2
  exit 2
fi

CURRENT=/var/lib/capy/staging/current
PREVIOUS=/var/lib/capy/staging/previous
UNIT=capy-staging-api
PORT=8082
LIB=/usr/local/libexec/capy

[[ -d "$RELEASE_DIR" ]] || exit 2
[[ -f "$RELEASE_DIR/capy-manifest.json" ]] || exit 2
python3 - "$RELEASE_DIR/capy-manifest.json" "$EXPECTED_SHA" <<'PY'
import json, sys
path, sha = sys.argv[1], sys.argv[2]
doc = json.load(open(path, encoding="utf-8"))
if doc.get("git_sha_full") != sha:
    sys.exit(1)
PY

PREV_TARGET=""
if [[ -L "$CURRENT" ]]; then
  PREV_TARGET="$(readlink -f "$CURRENT")"
fi

install -d -m 0755 /var/lib/capy/staging
ln -sfn "$RELEASE_DIR" "${CURRENT}.next"
mv -Tf "${CURRENT}.next" "$CURRENT"

fatal_rollback_failure() {
  echo "capy-deploy: FATAL rollback could not restore service" >&2
  exit 2
}

prev_sha_for_health() {
  if [[ -n "${1:-}" && -f "$1/capy-manifest.json" ]]; then
    python3 -c "import json; print(json.load(open('$1/capy-manifest.json', encoding='utf-8'))['git_sha_full'])"
  else
    echo ""
  fi
}

rollback_service() {
  local prev_sha
  prev_sha="$(prev_sha_for_health "${PREV_TARGET:-}")"
  if [[ -n "$PREV_TARGET" ]]; then
    ln -sfn "$PREV_TARGET" "${CURRENT}.next"
    mv -Tf "${CURRENT}.next" "$CURRENT"
  else
    rm -f "$CURRENT"
  fi
  timeout 60 systemctl restart "$UNIT" || fatal_rollback_failure
  if [[ -n "$prev_sha" ]]; then
    "$LIB/libexec/health-check.sh" "$PORT" "$prev_sha" || fatal_rollback_failure
  else
    "$LIB/libexec/health-check.sh" "$PORT" || fatal_rollback_failure
  fi
  if [[ -n "$PREV_TARGET" ]]; then
    [[ "$(readlink -f "$CURRENT")" == "$PREV_TARGET" ]] || fatal_rollback_failure
  else
    [[ ! -e "$CURRENT" ]] || fatal_rollback_failure
  fi
}

if [[ "$(readlink -f "$CURRENT")" != "$(readlink -f "$RELEASE_DIR")" ]]; then
  echo "capy-deploy: pointer switch failed" >&2
  exit 2
fi

if ! timeout 60 systemctl restart "$UNIT"; then
  echo "capy-deploy: restart failed" >&2
  rollback_service
  exit 1
fi

if ! "$LIB/libexec/health-check.sh" "$PORT" "$EXPECTED_SHA"; then
  echo "capy-deploy: health or running SHA failed" >&2
  rollback_service
  exit 1
fi

if [[ "$(readlink -f "$CURRENT")" != "$(readlink -f "$RELEASE_DIR")" ]]; then
  rollback_service
  exit 2
fi

if [[ -n "$PREV_TARGET" ]]; then
  ln -sfn "$PREV_TARGET" "${PREVIOUS}.next"
  mv -Tf "${PREVIOUS}.next" "$PREVIOUS"
fi
echo "capy-deploy: activate_ok git_sha=${EXPECTED_SHA}" >&2