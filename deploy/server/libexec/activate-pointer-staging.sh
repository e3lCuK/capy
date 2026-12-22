#!/usr/bin/env bash
# Switch current symlink BEFORE systemd restart; rollback on failure.
set -euo pipefail

CAPY_LIB_ROOT="${CAPY_LIB_ROOT:-/usr/local/libexec/capy}"
# shellcheck source=/dev/null
source "${CAPY_LIB_ROOT}/lib/paths-staging.env"
. "${CAPY_LIB_ROOT}/libexec/common.sh"

NEW_RELEASE="${CAPY_ACTIVATE_RELEASE_DIR:?}"
[[ -d "$NEW_RELEASE" ]] || die "release dir missing"

PREV_TARGET=""
if [[ -L "${CAPY_CURRENT_LINK}" ]]; then
  PREV_TARGET="$(readlink -f "${CAPY_CURRENT_LINK}")"
fi

install -d -m 0755 "$(dirname "${CAPY_CURRENT_LINK}")"
ln -sfn "${NEW_RELEASE}" "${CAPY_CURRENT_LINK}"

rollback_pointer() {
  if [[ -n "$PREV_TARGET" ]]; then
    ln -sfn "${PREV_TARGET}" "${CAPY_CURRENT_LINK}"
  else
    rm -f "${CAPY_CURRENT_LINK}"
  fi
}

if ! "${CAPY_LIB_ROOT}/libexec/systemctl-wrapper.sh" restart "${CAPY_SYSTEMD_UNIT}"; then
  log "systemd restart failed; rolling back pointer"
  rollback_pointer
  "${CAPY_LIB_ROOT}/libexec/systemctl-wrapper.sh" restart "${CAPY_SYSTEMD_UNIT}" || true
  die "activation failed after restart error"
fi

if ! "${CAPY_LIB_ROOT}/libexec/health-check.sh" "${CAPY_HEALTH_PORT}"; then
  log "health check failed; rolling back pointer"
  rollback_pointer
  "${CAPY_LIB_ROOT}/libexec/systemctl-wrapper.sh" restart "${CAPY_SYSTEMD_UNIT}"
  if ! "${CAPY_LIB_ROOT}/libexec/health-check.sh" "${CAPY_HEALTH_PORT}"; then
    die "rollback health check failed"
  fi
  die "activation rolled back after health failure"
fi

if [[ -n "$PREV_TARGET" ]]; then
  ln -sfn "${PREV_TARGET}" "${CAPY_PREVIOUS_LINK}"
fi
log "activate_ok release=${NEW_RELEASE}"