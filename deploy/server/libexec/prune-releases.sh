#!/usr/bin/env bash
set -euo pipefail

ROLE="${1:?staging|production}"
CAPY_LIB_ROOT="${CAPY_LIB_ROOT:-/usr/local/libexec/capy}"
if [[ "$ROLE" == staging ]]; then
  # shellcheck source=/dev/null
  source "${CAPY_LIB_ROOT}/lib/paths-staging.env"
else
  # shellcheck source=/dev/null
  source "${CAPY_LIB_ROOT}/lib/paths-production.env"
fi

KEEP=("$(readlink -f "${CAPY_CURRENT_LINK}" 2>/dev/null || true)")
PREV="$(readlink -f "${CAPY_PREVIOUS_LINK}" 2>/dev/null || true)"
if [[ -n "$PREV" ]]; then
  KEEP+=("$PREV")
fi

mapfile -t ALL < <(find "${CAPY_RELEASES_ROOT}" -mindepth 1 -maxdepth 1 -type d | sort)
count=${#ALL[@]}
max="${CAPY_MAX_RELEASE_DIRS:-6}"
if (( count <= max )); then
  exit 0
fi

for dir in "${ALL[@]}"; do
  for k in "${KEEP[@]}"; do
    [[ "$dir" == "$k" ]] && continue 2
  done
  rm -rf "$dir"
  ((count--))
  (( count <= max )) && break
done