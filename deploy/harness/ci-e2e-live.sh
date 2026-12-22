#!/usr/bin/env bash
# Real sshd ForceCommand, sudoers, systemd, PostgreSQL-backed HTTP (no curl/systemctl mocks).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PREFIX="${CAPY_E2E_PREFIX:?}"
CAPY_ROOT="${CAPY_ROOT:?}"
LIB="${PREFIX}/libexec/capy"
ART="${CAPY_ART_DIR:?}"
META="$ART/capy-release.meta.json"
GIT=$(python3 -c "import json;print(json.load(open('$META'))['git_sha_full'])")

fail() {
  echo "LIVE ASSERT FAIL: $*" >&2
  systemctl status capy-e2e-staging-api.service capy-e2e-prod-api.service 2>/dev/null || true
  journalctl -u capy-e2e-staging-api.service -u capy-e2e-prod-api.service --no-pager -n 80 2>/dev/null || true
  exit 1
}

[[ "$(id -u)" -eq 0 ]] || fail "root required"
[[ -n "${DATABASE_URL:-}" ]] || fail "DATABASE_URL required"
for bin in sshd node systemctl openssl curl flock; do
  command -v "$bin" >/dev/null || fail "missing $bin"
done

STAGING_PORT=18082
PROD_PORT=18081
SSHD_PORT=52222
PROD_PREFIX="${PREFIX}/e2e-prod"
PROD_ROOT="${PROD_PREFIX}/var-lib-capy"
PROD_LIB="${PROD_PREFIX}/libexec/capy"

cleanup() {
  systemctl stop capy-e2e-staging-api.service capy-e2e-prod-api.service 2>/dev/null || true
  [[ -f /etc/sudoers.d/99-capy-e2e-harness ]] && rm -f /etc/sudoers.d/99-capy-e2e-harness
  [[ -n "${SSHD_PID:-}" ]] && kill "$SSHD_PID" 2>/dev/null || true
}
trap cleanup EXIT

CUR="${CAPY_ROOT}/staging/current"
API_DIST="$(readlink -f "$CUR")/artifacts/api-server/dist"
[[ -L "$CUR" && -f "$API_DIST/index.mjs" ]] || fail "staging current/api missing before live systemd"
runuser -u capy-e2e-staging -- test -r "$API_DIST/index.mjs" || fail "capy-e2e-staging cannot read API before live systemd"

UNIT=capy-e2e-staging-api.service
cat >"/etc/systemd/system/${UNIT}" <<EOF
[Unit]
Description=Capy E2E staging API
After=network.target

[Service]
Type=simple
User=capy-e2e-staging
Group=capy-e2e-staging
Environment=PORT=${STAGING_PORT}
Environment=DATABASE_URL=${DATABASE_URL}
Environment=SESSION_SECRET=0123456789abcdef0123456789abcdef01234567
Environment=NODE_ENV=test
WorkingDirectory=${API_DIST}
ExecStart=/usr/bin/node index.mjs
Restart=on-failure
TimeoutStartSec=120

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable "${UNIT}"
systemctl restart "${UNIT}"
for _ in $(seq 1 90); do
  if systemctl is-active --quiet "${UNIT}" && /usr/bin/curl -fsS "http://127.0.0.1:${STAGING_PORT}/api" | grep -q ok; then
    break
  fi
  sleep 1
done
/usr/bin/curl -fsS "http://127.0.0.1:${STAGING_PORT}/api/version" | grep -q "$GIT" || fail "staging API version before ssh"

SSH_BASE="${PREFIX}/ssh-live"
rm -rf "$SSH_BASE"
install -d -m 0700 "$SSH_BASE/authorized"
ssh-keygen -t ed25519 -f "$SSH_BASE/host" -N "" -q
ssh-keygen -t ed25519 -f "$SSH_BASE/deploy" -N "" -q
cp "$SSH_BASE/deploy.pub" "$SSH_BASE/authorized/keys"
chmod 0600 "$SSH_BASE/authorized/keys"

if ! id capy-deploy-e2e &>/dev/null; then
  useradd --system -s /bin/bash capy-deploy-e2e
fi

cat >"/etc/sudoers.d/99-capy-e2e-harness" <<EOF
Defaults:capy-deploy-e2e env_reset,!setenv
capy-deploy-e2e ALL=(root) NOPASSWD: ${LIB}/libexec/supervisor-staging.harness ""
EOF
visudo -cf /etc/sudoers.d/99-capy-e2e-harness

SSHD_CFG="$SSH_BASE/sshd_config"
cat >"$SSHD_CFG" <<EOF
Port ${SSHD_PORT}
ListenAddress 127.0.0.1
HostKey ${SSH_BASE}/host
PidFile ${SSH_BASE}/sshd.pid
AuthorizedKeysFile ${SSH_BASE}/authorized/keys
PasswordAuthentication no
PermitRootLogin no
UsePAM no
Match User capy-deploy-e2e
  ForceCommand sudo -n ${LIB}/libexec/supervisor-staging.harness
  PermitTTY no
  AllowTcpForwarding no
EOF
sshd -t -f "$SSHD_CFG"
/usr/sbin/sshd -f "$SSHD_CFG"
SSHD_PID="$(cat "$SSH_BASE/sshd.pid")"

stream_payload() {
  local sha size
  sha=$(python3 -c "import json;print(json.load(open('$META'))['sha256'])")
  size=$(python3 -c "import json;print(json.load(open('$META'))['size_bytes'])")
  printf 'CAPY_DEPLOY_V1\n'
  printf 'target=staging\n'
  printf 'git_sha=%s\nsha256=%s\nsize=%s\n\n' "$GIT" "$sha" "$size"
  cat "$ART/capy-release.tar"
}

stream_payload | ssh -T -i "$SSH_BASE/deploy" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
  -p "$SSHD_PORT" capy-deploy-e2e@127.0.0.1 || fail "staging ssh forced-command deploy failed"

systemctl restart "${UNIT}"
"${LIB}/libexec/health-check.sh" "$STAGING_PORT" "$GIT" || fail "post-ssh staging health/running SHA"

# --- production: separate tree, users, supervisor ---
rm -rf "$PROD_PREFIX"
CAPY_E2E_PREFIX="$PROD_PREFIX"
# shellcheck source=deploy/harness/e2e-layout.sh
source "$ROOT/deploy/harness/e2e-layout.sh"
install -d -m 0755 "$PROD_LIB"/{lib,libexec}
install -d -m 0700 "$PROD_PREFIX/capy-deploy/production"
PROD_CAPY="$PROD_ROOT"
install -d -m 0755 "$PROD_CAPY/production" "$PROD_CAPY/releases/production"

groupadd -f capy-e2e-prod 2>/dev/null || true
id capy-e2e-prod &>/dev/null || useradd --system -g capy-e2e-prod -s /usr/sbin/nologin capy-e2e-prod
id capy-extract-e2e-prod &>/dev/null || useradd --system -s /usr/sbin/nologin capy-extract-e2e-prod

for p in "$PROD_PREFIX" "$PROD_CAPY" "$PROD_CAPY/production" "$PROD_CAPY/releases" "$PROD_CAPY/releases/production"; do
  setfacl -m u:capy-e2e-prod:--x "$p"
  setfacl -m u:www-data:--x "$p"
done

cp -a "$LIB/lib/"*.py "$PROD_LIB/lib/"
cp "$ROOT/deploy/server/libexec/supervisor-production" \
  "$ROOT/deploy/server/libexec/activate-production.sh" \
  "$ROOT/deploy/server/libexec/health-check.sh" \
  "$ROOT/deploy/server/libexec/verify-running-sha.sh" \
  "$ROOT/deploy/server/libexec/prune-releases-production.sh" "$PROD_LIB/libexec/"

for f in "$PROD_LIB/lib/"*.py; do
  sed -i "s|capy-extract-production|capy-extract-e2e-prod|g" "$f"
  patch_capy_paths_production "$f" "$PROD_CAPY" "$PROD_PREFIX"
done
export CAPY_LIB_ROOT="$PROD_CAPY"
export CAPY_E2E_PREFIX="$PROD_PREFIX"
export CAPY_PRODUCTION_RUNTIME_USER=capy-e2e-prod
export CAPY_PRODUCTION_RUNTIME_GROUP=capy-e2e-prod
sed -i "s|/usr/local/libexec/capy|${PROD_LIB}|g" "$PROD_LIB/lib/"*.py "$PROD_LIB/libexec/"*
for f in "$PROD_LIB/libexec/"*; do
  patch_capy_paths_production "$f" "$PROD_CAPY" "$PROD_PREFIX"
done
sed -i "s|capy-prod-api|capy-e2e-prod-api|g" "$PROD_LIB/libexec/activate-production.sh"
sed -i "s|\\bcapy\\b|capy-e2e-prod|g" "$PROD_LIB/libexec/activate-production.sh"
sed -i "s|:8081|:${PROD_PORT}|g" "$PROD_LIB/libexec/activate-production.sh"

cat >"/etc/systemd/system/capy-e2e-prod-api.service" <<EOF
[Unit]
Description=Capy E2E production API

[Service]
Type=simple
User=capy-e2e-prod
Group=capy-e2e-prod
Environment=PORT=${PROD_PORT}
Environment=DATABASE_URL=${DATABASE_URL}
Environment=SESSION_SECRET=0123456789abcdef0123456789abcdef01234567
Environment=NODE_ENV=test
WorkingDirectory=${PROD_CAPY}/production/current/artifacts/api-server/dist
ExecStart=/usr/bin/node index.mjs
Restart=on-failure
EOF
systemctl daemon-reload

SHA=$(python3 -c "import json;print(json.load(open('$META'))['sha256'])")
SIZE=$(python3 -c "import json;print(json.load(open('$META'))['size_bytes'])")
{
  printf 'CAPY_DEPLOY_V1\n'
  printf 'target=production\n'
  printf 'git_sha=%s\nsha256=%s\nsize=%s\n\n' "$GIT" "$SHA" "$SIZE"
  cat "$ART/capy-release.tar"
} | env CAPY_LIB_ROOT="$PROD_CAPY" CAPY_E2E_PREFIX="$PROD_PREFIX" \
  CAPY_PRODUCTION_RUNTIME_USER=capy-e2e-prod CAPY_PRODUCTION_RUNTIME_GROUP=capy-e2e-prod \
  PYTHONPATH="$PROD_LIB/lib" python3 "$PROD_LIB/lib/supervisor_production.py" \
  || fail "production supervisor deploy failed"

systemctl enable --now capy-e2e-prod-api.service
systemctl restart capy-e2e-prod-api.service
"${PROD_LIB}/libexec/health-check.sh" "$PROD_PORT" "$GIT" || fail "production running SHA failed"

RUNUSER=/usr/bin/runuser
$RUNUSER -u www-data -- test ! -r "${PROD_CAPY}/production/current/artifacts/api-server/dist/index.mjs" || fail "www-data must not read prod API"

echo "ci-e2e-live: ALL PASSED"