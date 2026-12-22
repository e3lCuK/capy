#!/usr/bin/env bash
# Receives CAPY_DEPLOY_V1 stream on stdin, validates, extracts, activates release.
set -euo pipefail

. /usr/local/libexec/capy/libexec/common.sh

ROLE="${CAPY_DEPLOY_ROLE:?}"
case "$ROLE" in
  staging)
    LOCK_FILE="/run/lock/capy-deploy-staging.lock"
    RELEASES_ROOT="/opt/capy/staging/releases"
    CURRENT_LINK="/opt/capy/staging/current"
    PREVIOUS_LINK="/opt/capy/staging/previous"
  RUN_AS_USER="capy-staging"
  RUN_AS_GROUP="capy-staging"
  HEALTH_PORT=8082
    ;;
  production)
    LOCK_FILE="/run/lock/capy-deploy-production.lock"
    RELEASES_ROOT="/opt/capy/prod/releases"
    CURRENT_LINK="/opt/capy/prod/current"
    PREVIOUS_LINK="/opt/capy/prod/previous"
  RUN_AS_USER="capy"
  RUN_AS_GROUP="capy"
  HEALTH_PORT=8081
    ;;
  *) die "unknown role ${ROLE}" ;;
esac

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  die "another ${ROLE} deployment is in progress"
fi

HEADER_JSON="$(read_deploy_header "$ROLE")"
GIT_SHA="$(printf '%s' "$HEADER_JSON" | jq -r .gitSha)"
SHA256="$(printf '%s' "$HEADER_JSON" | jq -r .sha256)"
SIZE_BYTES="$(printf '%s' "$HEADER_JSON" | jq -r .sizeBytes)"

INBOX="$(mktemp -d "/var/tmp/capy-${ROLE}-XXXXXX")"
ARCHIVE="$INBOX/archive.tar"
trap 'rm -rf "$INBOX"' EXIT

# Stream bounded payload after header blank line.
if ! head -c "$SIZE_BYTES" | tee "$ARCHIVE" | wc -c | awk -v expected="$SIZE_BYTES" '{exit ($1==expected)?0:1}'; then
  die "archive size mismatch"
fi

printf '%s  %s\n' "$SHA256" "$ARCHIVE" | sha256sum -c - >/dev/null || die "sha256 mismatch"

# Validate member list before extraction (non-root).
LIST_FILE="$INBOX/list.tsv"
tar -tvf "$ARCHIVE" | awk '{
  type=$1; size=0;
  if (substr(type,1,1)=="l") { print $6 "\tsymlink\t0"; next }
  if (substr(type,1,1)=="h") { print $6 "\thardlink\t0"; next }
  if (substr(type,1,1)=="b" || substr(type,1,1)=="c") { print $6 "\tother\t0"; next }
  if (substr(type,1,1)=="d") { print $6 "\tdirectory\t0"; next }
  size=$3; print $6 "\tfile\t" size
}' >"$LIST_FILE"

node /usr/local/libexec/capy/lib/validate-tar-list.mjs <"$LIST_FILE" >/dev/null

RELEASE_DIR="${RELEASES_ROOT}/${GIT_SHA}"
install -d -o "$RUN_AS_USER" -g "$RUN_AS_GROUP" -m 0750 "$RELEASE_DIR"

sudo -u "$RUN_AS_USER" -g "$RUN_AS_GROUP" tar -xf "$ARCHIVE" \
  -C "$RELEASE_DIR" \
  --no-same-owner \
  --no-same-permissions \
  --anchored \
  --exclude='../*' \
  artifacts capy-manifest.json

/usr/local/libexec/capy/libexec/activate-release.sh \
  "$ROLE" "$RELEASE_DIR" "$CURRENT_LINK" "$PREVIOUS_LINK" "$HEALTH_PORT"

log "deploy_ok role=${ROLE} git_sha=${GIT_SHA}"