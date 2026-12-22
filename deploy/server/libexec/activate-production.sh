#!/usr/bin/env bash
set -euo pipefail

RELEASE_DIR="${1:?}"
EXPECTED_SHA="${2:?}"

case "$RELEASE_DIR" in
  /var/lib/capy/releases/production/[a-f0-9][a-f0-9]*) ;;
  *)
    echo "capy-deploy: invalid release path" >&2
    exit 2
    ;;
esac

[[ "$EXPECTED_SHA" == "${RELEASE_DIR##*/}" ]] || exit 2

CURRENT=/var/lib/capy/production/current
PREVIOUS=/var/lib/capy/production/previous
UNIT=capy-prod-api
PORT=8081
LIB=/usr/local/libexec/capy

python3 - "$RELEASE_DIR/capy-manifest.json" "$EXPECTED_SHA" <<'PY'
import json, sys
doc = json.load(open(sys.argv[1], encoding="utf-8"))
sys.exit(0 if doc.get("git_sha_full") == sys.argv[2] else 1)
PY

PREV_TARGET=""
[[ -L $CURRENT ]] && PREV_TARGET="$(readlink -f "$CURRENT")"

ln -sfn "$RELEASE_DIR" "${CURRENT}.next"
mv -Tf "${CURRENT}.next" "$CURRENT"

fatal_rollback_failure() {
  echo "capy-deploy: FATAL rollback could not restore production" >&2
  exit 2
}

rollback_service() {
  if [[ -n "$PREV_TARGET" ]]; then
    ln -sfn "$PREV_TARGET" "${CURRENT}.next"
    mv -Tf "${CURRENT}.next" "$CURRENT"
  else
    rm -f "$CURRENT"
  fi
  timeout 60 systemctl restart "$UNIT" || fatal_rollback_failure
  "$LIB/libexec/health-check.sh" "$PORT" || fatal_rollback_failure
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
  rollback_service
  exit 1
fi
if ! "$LIB/libexec/health-check.sh" "$PORT"; then
  rollback_service
  exit 1
fi

runuser -u capy -- test -r "$RELEASE_DIR/artifacts/api-server/dist/index.mjs" || {
  rollback_service
  exit 2
}

if id www-data &>/dev/null; then
  runuser -u www-data -- test -r "$RELEASE_DIR/artifacts/bank-game/dist/public/index.html" || {
    rollback_service
    exit 2
  }
fi

if [[ -n "$PREV_TARGET" ]]; then
  ln -sfn "$PREV_TARGET" "${PREVIOUS}.next"
  mv -Tf "${PREVIOUS}.next" "$PREVIOUS"
fi
echo "capy-deploy: activate_ok git_sha=${EXPECTED_SHA}" >&2