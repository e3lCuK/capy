#!/usr/bin/env bash
# Shared helpers for Capy deploy entry scripts (installed root-owned, no eval).
set -euo pipefail

CAPY_LIBEXEC_ROOT="/usr/local/libexec/capy"

log() {
  printf '%s capy-deploy: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2
}

die() {
  log "ERROR: $*"
  exit 1
}

read_deploy_header() {
  local role="$1"
  local block=""
  local line=""
  while IFS= read -r line; do
    if [[ -z "$line" ]]; then
      break
    fi
    block+="${line}"$'\n'
  done
  node "${CAPY_LIBEXEC_ROOT}/lib/validate-header.mjs" "$role" <<<"$block"
}