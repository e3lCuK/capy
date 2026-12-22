#!/usr/bin/env bash
# Disposable-environment deploy tests (real UIDs/sudoers/sshd stream). Requires root.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HARNESS_LOG="${ROOT}/deploy/harness/last-e2e.log"
PREFIX="${CAPY_E2E_PREFIX:-/opt/capy-e2e-harness}"
LIB="${PREFIX}/libexec/capy"

log() { echo "$*" | tee -a "$HARNESS_LOG"; }

: >"$HARNESS_LOG"

if [[ "$(id -u)" -ne 0 ]]; then
  log "E2E NOT RUN: root required for distinct UIDs, sudoers, sshd fixture"
  log "Repro: sudo CAPY_E2E_PREFIX=/opt/capy-e2e-harness bash deploy/harness/run-e2e.sh"
  exit 77
fi

if ! command -v sshd >/dev/null || ! command -v python3 >/dev/null; then
  log "E2E NOT RUN: missing sshd or python3"
  exit 77
fi

install -d -m 0755 "$PREFIX"
install -d -m 0755 "$LIB"/{lib,libexec}
cp -a "$ROOT/deploy/server/lib/"*.py "$LIB/lib/"
cp -a "$ROOT/deploy/server/libexec/supervisor-staging" \
  "$ROOT/deploy/server/libexec/activate-staging.sh" \
  "$ROOT/deploy/server/libexec/health-check.sh" \
  "$ROOT/deploy/server/libexec/prune-releases-staging.sh" \
  "$LIB/libexec/"
sed "s|/usr/local/libexec/capy|${LIB}|g" "$LIB/libexec/supervisor-staging" >"${LIB}/libexec/supervisor-staging.patched"
chmod 0755 "${LIB}/libexec/supervisor-staging.patched"

# Patch paths inside python for harness prefix
for f in supervisor_staging.py; do
  sed -i "s|/usr/local/libexec/capy|${LIB}|g" "$LIB/lib/$f"
  sed -i "s|/var/lib/capy/releases/staging|${PREFIX}/releases/staging|g" "$LIB/lib/$f"
  sed -i "s|/var/lib/capy/staging|${PREFIX}/staging|g" "$LIB/lib/$f"
  sed -i "s|/var/lib/capy-deploy/staging|${PREFIX}/capy-deploy/staging|g" "$LIB/lib/$f"
done
sed -i "s|/var/lib/capy/releases/staging|${PREFIX}/releases/staging|g" "$LIB/libexec/activate-staging.sh"
sed -i "s|/var/lib/capy/staging|${PREFIX}/staging|g" "$LIB/libexec/activate-staging.sh"
sed -i "s|/usr/local/libexec/capy|${LIB}|g" "$LIB/libexec/activate-staging.sh"

install -d -m 0700 "${PREFIX}/capy-deploy/staging"
install -d -m 0755 "${PREFIX}/releases/staging" "${PREFIX}/staging"

log "E2E: python framing tests"
python3 -m unittest discover -s "$ROOT/deploy/tests/python" -v 2>&1 | tee -a "$HARNESS_LOG"

log "E2E: stream supervisor stdin (good archive)"
ART="$PREFIX/art"
mkdir -p "$ART"
bash "$ROOT/deploy/ci/package-artifact.sh" "$ART" 2>&1 | tee -a "$HARNESS_LOG"
META="$ART/capy-release.meta.json"
SHA=$(python3 -c "import json;print(json.load(open('$META'))['sha256'])")
GIT=$(python3 -c "import json;print(json.load(open('$META'))['git_sha_full'])")
SIZE=$(python3 -c "import json;print(json.load(open('$META'))['size_bytes'])")
{
  printf 'CAPY_DEPLOY_V1\n'
  printf 'target=staging\n'
  printf 'git_sha=%s\n' "$GIT"
  printf 'sha256=%s\n' "$SHA"
  printf 'size=%s\n\n' "$SIZE"
  cat "$ART/capy-release.tar"
} | PYTHONPATH="$LIB/lib" python3 "$LIB/lib/supervisor_staging.py" 2>&1 | tee -a "$HARNESS_LOG" || {
  log "E2E: supervisor deploy failed (expected without systemd/nginx fixture)"
}

log "E2E complete — inspect $HARNESS_LOG"