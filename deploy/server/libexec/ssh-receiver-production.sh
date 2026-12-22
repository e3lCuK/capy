#!/usr/bin/env bash
# Forced SSH entry: capy-deploy-production (stdin CAPY_DEPLOY_V1 + tarball only).
set -euo pipefail

CAPY_LIB_ROOT="${CAPY_LIB_ROOT:-/usr/local/libexec/capy}"
# shellcheck source=/dev/null
source "${CAPY_LIB_ROOT}/lib/paths-production.env"

. "${CAPY_LIB_ROOT}/libexec/common.sh"

if [[ "$(id -un)" != "${CAPY_SSH_RECEIVER_USER}" ]]; then
  die "wrong ssh receiver user"
fi

exec 8>"${CAPY_LOCK_FILE}"
if ! flock -n 8; then
  die "production deploy already in progress"
fi

HEADER_JSON="$(read_deploy_header production)"
GIT_SHA="$(printf '%s' "$HEADER_JSON" | jq -r .gitSha)"
SHA256="$(printf '%s' "$HEADER_JSON" | jq -r .sha256)"
SIZE_BYTES="$(printf '%s' "$HEADER_JSON" | jq -r .sizeBytes)"

rm -rf "${CAPY_SPOOL_ACTIVE:?}"/*
mkdir -p "${CAPY_SPOOL_ACTIVE}"

ARCHIVE="${CAPY_SPOOL_ACTIVE}/archive.tar"
META="${CAPY_SPOOL_ACTIVE}/job.json"

bytes_read=0
while [[ "$bytes_read" -lt "$SIZE_BYTES" ]]; do
  remaining=$((SIZE_BYTES - bytes_read))
  chunk=$(( remaining < 1048576 ? remaining : 1048576 ))
  if ! head -c "$chunk" >>"$ARCHIVE"; then
    die "short read on archive stream"
  fi
  bytes_read=$((bytes_read + chunk))
done

printf '%s  %s\n' "$SHA256" "$ARCHIVE" | sha256sum -c - >/dev/null || die "sha256 mismatch"

jq -n \
  --arg gitSha "$GIT_SHA" \
  --arg sha256 "$SHA256" \
  --argjson sizeBytes "$SIZE_BYTES" \
  '{gitSha:$gitSha, sha256:$sha256, sizeBytes:$sizeBytes}' >"$META"

exec sudo -n "${CAPY_SUPERVISOR}"