#!/usr/bin/env bash
# Arguments: validated release directory (root-only caller).
set -euo pipefail

RELEASE_DIR="${1:?}"

case "$RELEASE_DIR" in
  /var/lib/capy/releases/staging/[a-f0-9][a-f0-9]*)
    ;;
  *)
    echo "capy-deploy: invalid release path" >&2
    exit 1
    ;;
esac

CURRENT=/var/lib/capy/staging/current
PREVIOUS=/var/lib/capy/staging/previous
UNIT=capy-staging-api
PORT=8082

[[ -d "$RELEASE_DIR" ]] || exit 1

PREV_TARGET=""
if [[ -L "$CURRENT" ]]; then
  PREV_TARGET="$(readlink -f "$CURRENT")"
fi

install -d -m 0755 /var/lib/capy/staging
ln -sfn "$RELEASE_DIR" "${CURRENT}.next"
mv -Tf "${CURRENT}.next" "$CURRENT"

rollback_pointer() {
  if [[ -n "$PREV_TARGET" ]]; then
    ln -sfn "$PREV_TARGET" "${CURRENT}.next"
    mv -Tf "${CURRENT}.next" "$CURRENT"
  else
    rm -f "$CURRENT"
  fi
}

if ! timeout 60 systemctl restart "$UNIT"; then
  echo "capy-deploy: systemctl restart failed" >&2
  rollback_pointer
  timeout 60 systemctl restart "$UNIT" || true
  exit 1
fi

if ! /usr/local/libexec/capy/libexec/health-check.sh "$PORT"; then
  echo "capy-deploy: health failed" >&2
  rollback_pointer
  timeout 60 systemctl restart "$UNIT"
  /usr/local/libexec/capy/libexec/health-check.sh "$PORT" || exit 1
  exit 1
fi

if [[ -n "$PREV_TARGET" ]]; then
  ln -sfn "$PREV_TARGET" "${PREVIOUS}.next"
  mv -Tf "${PREVIOUS}.next" "$PREVIOUS"
fi
echo "capy-deploy: activate_ok release=${RELEASE_DIR}" >&2