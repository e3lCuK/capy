#!/usr/bin/env bash
# Production cutover install only — separate from staging. Does not modify staging sudoers/sshd.
set -euo pipefail

REPO_ROOT="${1:-}"
[[ -z "$REPO_ROOT" || ! -d "$REPO_ROOT/deploy/server" ]] && {
  echo "usage: install-production.sh /path/to/capy-checkout" >&2
  exit 1
}
[[ "$(id -u)" -ne 0 ]] && {
  echo "run as root" >&2
  exit 1
}

CAPY_LIB="/usr/local/libexec/capy"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP="/root/capy-production-install-backup-${STAMP}"
mkdir -p "$BACKUP"
[[ -d $CAPY_LIB ]] && cp -a "$CAPY_LIB" "$BACKUP/libexec-capy"
cp -a /etc/ssh/capy/authorized_keys "$BACKUP/" 2>/dev/null || true
cp -a /etc/ssh/sshd_config.d/90-capy-deploy-production.conf "$BACKUP/" 2>/dev/null || true
cp -a /etc/sudoers.d/99-capy-deploy-production "$BACKUP/" 2>/dev/null || true

install -m 0755 "$REPO_ROOT/deploy/server/libexec/supervisor-production" \
  "$REPO_ROOT/deploy/server/libexec/activate-production.sh" \
  "$REPO_ROOT/deploy/server/libexec/prune-releases-production.sh" \
  "$REPO_ROOT/deploy/server/libexec/health-check.sh" \
  "$REPO_ROOT/deploy/server/libexec/verify-running-sha.sh" \
  "$CAPY_LIB/libexec/"
install -m 0644 "$REPO_ROOT/deploy/server/lib/"*.py "$CAPY_LIB/lib/"

if ! id capy-deploy-production &>/dev/null; then
  useradd --system --home /var/lib/capy-deploy-production --shell /bin/bash capy-deploy-production
fi
passwd -l capy-deploy-production 2>/dev/null || true
if ! id capy-extract-production &>/dev/null; then
  useradd --system --home /var/lib/capy-extract-production --shell /usr/sbin/nologin capy-extract-production
fi

install -d -m 0700 -o root -g root /var/lib/capy-deploy/production
install -d -m 0755 /var/lib/capy/releases/production /var/lib/capy/production

CURRENT=/var/lib/capy/production/current
BOOT_API="/opt/capy/prod/artifacts/api-server/dist/index.mjs"
if [[ ! -L "$CURRENT" && -f "$BOOT_API" ]]; then
  BOOT_SHA="bootstrap-$(sha256sum "$BOOT_API" | awk '{print $1}' | cut -c1-12)"
  BOOT_DIR="/var/lib/capy/releases/production/${BOOT_SHA}"
  if [[ ! -f "${BOOT_DIR}/.capy-release-complete" ]]; then
    install -d -m 0750 "${BOOT_DIR}/artifacts/api-server/dist" "${BOOT_DIR}/artifacts/bank-game/dist/public"
    cp -a /opt/capy/prod/artifacts/api-server/dist/." "${BOOT_DIR}/artifacts/api-server/dist/"
    cp -a /opt/capy/prod/artifacts/bank-game/dist/public/." "${BOOT_DIR}/artifacts/bank-game/dist/public/" 2>/dev/null || true
    echo '{"protocol":"CAPY_ARTIFACT_V1","git_sha_full":"0000000000000000000000000000000000000000"}' >"${BOOT_DIR}/capy-manifest.json"
    touch "${BOOT_DIR}/.capy-release-complete"
  fi
  PYTHONPATH=$CAPY_LIB/lib python3 -c "from release_acl import apply_production_release_acls; from pathlib import Path; apply_production_release_acls(Path('$BOOT_DIR'))"
  ln -sfn "$BOOT_DIR" "${CURRENT}.bootstrap"
  mv -Tf "${CURRENT}.bootstrap" "$CURRENT"
fi

touch /etc/ssh/capy/authorized_keys_production
chmod 0640 /etc/ssh/capy/authorized_keys_production
chown root:root /etc/ssh/capy/authorized_keys_production
install -m 0644 "$REPO_ROOT/deploy/server/sshd/90-capy-deploy-production.conf" /etc/ssh/sshd_config.d/90-capy-deploy-production.conf
install -m 0440 "$REPO_ROOT/deploy/server/sudoers/99-capy-deploy-production" /etc/sudoers.d/99-capy-deploy-production
visudo -cf /etc/sudoers.d/99-capy-deploy-production
sshd -t
systemctl reload ssh 2>/dev/null || systemctl reload sshd
echo "Production install complete. CAPY_SSH_USER=capy-deploy-production. Backups: $BACKUP"