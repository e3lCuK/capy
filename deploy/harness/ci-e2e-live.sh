#!/usr/bin/env bash
# Real sshd ForceCommand, sudoers, systemd, and HTTP /api/version checks (staging + production supervisors).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PREFIX="${CAPY_E2E_PREFIX:?CAPY_E2E_PREFIX required}"
LIB="${PREFIX}/libexec/capy"
ART="${CAPY_ART_DIR:?CAPY_ART_DIR required}"
META="$ART/capy-release.meta.json"
GIT=$(python3 -c "import json;print(json.load(open('$META'))['git_sha_full'])")

fail() { echo "LIVE ASSERT FAIL: $*" >&2; exit 1; }

[[ "$(id -u)" -eq 0 ]] || fail "root required"
[[ -n "${DATABASE_URL:-}" ]] || fail "DATABASE_URL required for live API"
command -v sshd node systemctl openssl >/dev/null || fail "missing live deps"

STAGING_PORT=18082
PROD_PORT=18081
SSHD_PORT=52222

# --- staging live API unit (real systemd) ---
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
WorkingDirectory=${PREFIX}/staging/current/artifacts/api-server/dist
ExecStart=/usr/bin/node index.mjs
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now "${UNIT}"
trap 'systemctl stop '"${UNIT}"' 2>/dev/null || true' EXIT

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${STAGING_PORT}/api" | grep -q ok; then break; fi
  sleep 1
done
curl -fsS "http://127.0.0.1:${STAGING_PORT}/api/version" | grep -q "$GIT" || fail "live API version mismatch before ssh deploy"

# --- sshd + sudoers staging ---
SSH_BASE="${PREFIX}/ssh"
install -d -m 0700 "$SSH_BASE"
ssh-keygen -t ed25519 -f "$SSH_BASE/host" -N "" -q
ssh-keygen -t ed25519 -f "$SSH_BASE/deploy" -N "" -q
install -d -m 0700 "$SSH_BASE/authorized"
cp "$SSH_BASE/deploy.pub" "$SSH_BASE/authorized/keys"
chmod 0600 "$SSH_BASE/authorized/keys"

if ! id capy-deploy-e2e &>/dev/null; then
  useradd --system -s /bin/bash capy-deploy-e2e
fi

SUDOERS="/etc/sudoers.d/99-capy-e2e-harness"
cat >"$SUDOERS" <<EOF
Defaults:capy-deploy-e2e env_reset,!setenv
capy-deploy-e2e ALL=(root) NOPASSWD: ${LIB}/libexec/supervisor-staging.harness ""
EOF
visudo -cf "$SUDOERS"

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
Subsystem sftp internal-sftp
Match User capy-deploy-e2e
  ForceCommand sudo -n ${LIB}/libexec/supervisor-staging.harness
  PermitTTY no
  AllowTcpForwarding no
EOF

sshd -t -f "$SSHD_CFG"
/usr/sbin/sshd -f "$SSHD_CFG"
trap 'kill $(cat '"$SSH_BASE/sshd.pid"') 2>/dev/null || true; rm -f '"$SUDOERS"'' EXIT

stream_payload() {
  local sha git size
  sha=$(python3 -c "import json;print(json.load(open('$META'))['sha256'])")
  git=$(python3 -c "import json;print(json.load(open('$META'))['git_sha_full'])")
  size=$(python3 -c "import json;print(json.load(open('$META'))['size_bytes'])")
  printf 'CAPY_DEPLOY_V1\n'
  printf 'target=staging\n'
  printf 'git_sha=%s\nsha256=%s\nsize=%s\n\n' "$git" "$sha" "$size"
  cat "$ART/capy-release.tar"
}

stream_payload | ssh -T -i "$SSH_BASE/deploy" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
  -p "$SSHD_PORT" capy-deploy-e2e@127.0.0.1 || fail "ssh forced-command deploy failed"

systemctl restart "${UNIT}"
"${LIB}/libexec/health-check.sh" "$STAGING_PORT" "$GIT" || fail "post-ssh health/running SHA failed"

# --- production supervisor smoke (stream to python stdin, distinct paths) ---
PROD_PREFIX="${PREFIX}-prod"
PROD_LIB="${PROD_PREFIX}/libexec/capy"
install -d -m 0755 "$PROD_LIB"/{lib,libexec}
install -d -m 0755 "$PROD_PREFIX/releases/production" "$PROD_PREFIX/production"
install -d -m 0700 "$PROD_PREFIX/capy-deploy/production"
cp -a "$LIB/lib/"*.py "$PROD_LIB/lib/"
cp "$ROOT/deploy/server/libexec/supervisor-production" "$ROOT/deploy/server/libexec/activate-production.sh" \
  "$ROOT/deploy/server/libexec/health-check.sh" "$ROOT/deploy/server/libexec/prune-releases-production.sh" "$PROD_LIB/libexec/"

groupadd -f capy-e2e-prod 2>/dev/null || true
id capy-e2e-prod &>/dev/null || useradd --system -g capy-e2e-prod -s /usr/sbin/nologin capy-e2e-prod
id capy-extract-e2e-prod &>/dev/null || useradd --system -s /usr/sbin/nologin capy-extract-e2e-prod

for f in "$PROD_LIB/lib/supervisor_production.py" "$PROD_LIB/lib/release_acl.py"; do
  sed -i "s|capy-extract-production|capy-extract-e2e-prod|g" "$f"
  sed -i "s|capy-extract-production|capy-extract-e2e-prod|g" "$f"
  sed -i "s|grp.getgrnam(\"capy\")|grp.getgrnam(\"capy-e2e-prod\")|g" "$f"
  sed -i 's/runtime = "capy"/runtime = "capy-e2e-prod"/g' "$f"
  sed -i "s|u:capy:|u:capy-e2e-prod:|g" "$f"
  sed -i "s|g:capy:|g:capy-e2e-prod:|g" "$f"
  sed -i "s|/var/lib/capy/releases/production|${PROD_PREFIX}/releases/production|g" "$f"
  sed -i "s|/var/lib/capy/production|${PROD_PREFIX}/production|g" "$f"
  sed -i "s|${PROD_PREFIX}/var-lib-capy/production|${PROD_PREFIX}/production|g" "$f" || true
  sed -i "s|/var/lib/capy|${PROD_PREFIX}/var-lib-capy|g" "$f"
done
sed -i "s|/usr/local/libexec/capy|${PROD_LIB}|g" "$PROD_LIB/lib/supervisor_production.py" "$PROD_LIB/libexec/"*
sed -i "s|/var/lib/capy/releases/production|${PROD_PREFIX}/releases/production|g" "$PROD_LIB/libexec/"*
sed -i "s|/var/lib/capy/production|${PROD_PREFIX}/production|g" "$PROD_LIB/libexec/"*
sed -i "s|\\bcapy-prod-api|capy-e2e-prod-api|g" "$PROD_LIB/libexec/activate-production.sh"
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
WorkingDirectory=${PROD_PREFIX}/production/current/artifacts/api-server/dist
ExecStart=/usr/bin/node index.mjs
Restart=on-failure
EOF

systemctl daemon-reload

# Bootstrap prod current from staging release for first start
REL="$(readlink -f "$PREFIX/staging/current")"
ln -sfn "$REL" "$PROD_PREFIX/production/current"
systemctl enable --now capy-e2e-prod-api.service

SHA=$(python3 -c "import json;print(json.load(open('$META'))['sha256'])")
SIZE=$(python3 -c "import json;print(json.load(open('$META'))['size_bytes'])")
printf 'CAPY_DEPLOY_V1\n' >"$PROD_PREFIX/stream.txt"
printf 'target=production\n' >>"$PROD_PREFIX/stream.txt"
printf 'git_sha=%s\nsha256=%s\nsize=%s\n\n' "$GIT" "$SHA" "$SIZE" >>"$PROD_PREFIX/stream.txt"
cat "$ART/capy-release.tar" >>"$PROD_PREFIX/stream.txt"

PYTHONPATH="$PROD_LIB/lib" python3 "$PROD_LIB/lib/supervisor_production.py" <"$PROD_PREFIX/stream.txt" || fail "production supervisor deploy failed"
systemctl restart capy-e2e-prod-api.service
"${PROD_LIB}/libexec/health-check.sh" "$PROD_PORT" "$GIT" || fail "production running SHA failed"

echo "ci-e2e-live: ALL PASSED"