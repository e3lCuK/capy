#!/usr/bin/env bash
# Atomic current symlink switch with local health check and rollback.
set -euo pipefail

. /usr/local/libexec/capy/libexec/common.sh

ROLE="${1:?}"
RELEASE_DIR="${2:?}"
CURRENT_LINK="${3:?}"
PREVIOUS_LINK="${4:?}"
HEALTH_PORT="${5:?}"

PREV_TARGET=""
if [[ -L "$CURRENT_LINK" ]]; then
  PREV_TARGET="$(readlink -f "$CURRENT_LINK")"
  ln -sfn "$PREV_TARGET" "$PREVIOUS_LINK"
fi

ln -sfn "$RELEASE_DIR" "${CURRENT_LINK}.next"

case "$ROLE" in
  staging) systemctl reload-or-restart capy-staging-api ;;
  production) systemctl reload-or-restart capy-prod-api ;;
  *) die "unknown role" ;;
esac

if ! /usr/local/libexec/capy/libexec/health-check.sh "$HEALTH_PORT"; then
  log "health_failed role=${ROLE}, rolling back"
  if [[ -n "$PREV_TARGET" ]]; then
    ln -sfn "$PREV_TARGET" "$CURRENT_LINK"
  else
    rm -f "$CURRENT_LINK"
  fi
  case "$ROLE" in
    staging) systemctl reload-or-restart capy-staging-api ;;
    production) systemctl reload-or-restart capy-prod-api ;;
  esac
  die "activation rolled back"
fi

mv -Tf "${CURRENT_LINK}.next" "$CURRENT_LINK"
log "activate_ok role=${ROLE} release=${RELEASE_DIR}"