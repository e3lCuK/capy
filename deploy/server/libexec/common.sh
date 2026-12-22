#!/usr/bin/env bash
# Shared helpers for Capy deploy entry scripts (installed root-owned, no eval).
set -euo pipefail

CAPY_LIB_ROOT="${CAPY_LIB_ROOT:-/usr/local/libexec/capy}"

log() {
  printf '%s capy-deploy: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2
}

die() {
  log "ERROR: $*"
  exit 1
}

read_deploy_header() {
  local role="$1"
  local block="" line=""
  while IFS= read -r line; do
    [[ -z "$line" ]] && break
    block+="${line}"$'\n'
  done
  node "${CAPY_LIB_ROOT}/lib/validate-header.mjs" "$role" <<<"$block"
}