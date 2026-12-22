#!/usr/bin/env bash
# Best-effort retention trim — never deletes current or previous releases.
set -uo pipefail
ROOT=/var/lib/capy/releases/staging
CURRENT=/var/lib/capy/staging/current
PREVIOUS=/var/lib/capy/staging/previous
LOCK=/var/lib/capy-deploy/staging/deploy.lock
MAX=6

exec 7>>"$LOCK"
if ! flock -n 7; then
  echo "capy-deploy: prune skipped (deploy lock held)" >&2
  exit 0
fi

KEEP=()
[[ -L $CURRENT ]] && KEEP+=("$(readlink -f "$CURRENT")")
[[ -L $PREVIOUS ]] && KEEP+=("$(readlink -f "$PREVIOUS")")
mapfile -t ALL < <(find "$ROOT" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | sort)
count=${#ALL[@]}
(( count <= MAX )) && exit 0
for dir in "${ALL[@]}"; do
  skip=0
  for k in "${KEEP[@]}"; do
  [[ "$dir" == "$k" ]] && skip=1 && break
  done
  (( skip )) && continue
  if [[ -f "$dir/.capy-release-complete" ]]; then
    rm -rf "$dir" 2>/dev/null || echo "capy-deploy: prune could not remove $dir (non-fatal)" >&2
  fi
  ((count--))
  (( count <= MAX )) && break
done
exit 0