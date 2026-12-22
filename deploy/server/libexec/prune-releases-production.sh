#!/usr/bin/env bash
set -euo pipefail
ROOT=/var/lib/capy/releases/production
CURRENT=/var/lib/capy/production/current
PREVIOUS=/var/lib/capy/production/previous
MAX=6
KEEP=()
[[ -L $CURRENT ]] && KEEP+=("$(readlink -f "$CURRENT")")
[[ -L $PREVIOUS ]] && KEEP+=("$(readlink -f "$PREVIOUS")")
mapfile -t ALL < <(find "$ROOT" -mindepth 1 -maxdepth 1 -type d | sort)
count=${#ALL[@]}
(( count <= MAX )) && exit 0
for dir in "${ALL[@]}"; do
  for k in "${KEEP[@]}"; do [[ "$dir" == "$k" ]] && continue 2; done
  rm -rf "$dir"
  ((count--))
  (( count <= MAX )) && break
done