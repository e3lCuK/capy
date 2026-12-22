#!/usr/bin/env bash
# Staging-only install. Does NOT create production users, sudoers, or sshd production Match.
set -euo pipefail

REPO_ROOT="${1:-}"
if [[ -z "$REPO_ROOT" || ! -d "$REPO_ROOT/deploy/server" ]]; then
  echo "usage: install-staging.sh /path/to/capy-checkout" >&2
  exit 1
fi
[[ "$(id -u)" -ne 0 ]] && {
  echo "run as root" >&2
  exit 1
}

CAPY_LIB="/usr/local/libexec/capy"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP="/root/capy-install-backup-${STAMP}"
mkdir -p "$BACKUP"

for bin in python3 curl flock timeout setfacl systemctl sshd visudo; do
  command -v "$bin" >/dev/null || {
    echo "missing: $bin" >&2
    exit 1
  }
done

sshd -t

[[ -d $CAPY_LIB ]] && cp -a "$CAPY_LIB" "$BACKUP/libexec-capy"
[[ -f /etc/ssh/capy/authorized_keys ]] && cp -a /etc/ssh/capy/authorized_keys "$BACKUP/"
[[ -f /etc/ssh/capy/authorized_keys_staging ]] && cp -a /etc/ssh/capy/authorized_keys_staging "$BACKUP/"
[[ -f /etc/ssh/sshd_config.d/90-capy-deploy.conf ]] && cp -a /etc/ssh/sshd_config.d/90-capy-deploy.conf "$BACKUP/"
[[ -f /etc/ssh/sshd_config.d/90-capy-deploy-staging.conf ]] && cp -a /etc/ssh/sshd_config.d/90-capy-deploy-staging.conf "$BACKUP/"
[[ -f /etc/sudoers.d/99-capy-deploy-staging ]] && cp -a /etc/sudoers.d/99-capy-deploy-staging "$BACKUP/"

install -d -m 0755 "$CAPY_LIB"/{libexec,lib}
install -m 0755 "$REPO_ROOT/deploy/server/libexec/supervisor-staging" \
  "$REPO_ROOT/deploy/server/libexec/activate-staging.sh" \
  "$REPO_ROOT/deploy/server/libexec/health-check.sh" \
  "$REPO_ROOT/deploy/server/libexec/verify-running-sha.sh" \
  "$REPO_ROOT/deploy/server/libexec/prune-releases-staging.sh" \
  "$CAPY_LIB/libexec/"
install -m 0644 "$REPO_ROOT/deploy/server/lib/"*.py "$CAPY_LIB/lib/"

if ! id capy-deploy-staging &>/dev/null; then
  useradd --system --home /var/lib/capy-deploy-staging --shell /bin/bash capy-deploy-staging
fi
passwd -l capy-deploy-staging 2>/dev/null || true
usermod -s /bin/bash capy-deploy-staging
chown root:capy-deploy-staging /var/lib/capy-deploy-staging
chmod 0750 /var/lib/capy-deploy-staging
rm -f /var/lib/capy-deploy-staging/.profile /var/lib/capy-deploy-staging/.bashrc

if ! id capy-extract-staging &>/dev/null; then
  useradd --system --home /var/lib/capy-extract-staging --shell /usr/sbin/nologin capy-extract-staging
fi

install -d -m 0700 -o root -g root /var/lib/capy-deploy/staging
install -d -m 0755 /var/lib/capy/releases/staging /var/lib/capy/staging

CURRENT=/var/lib/capy/staging/current
BOOT_API="/opt/capy/staging/artifacts/api-server/dist/index.mjs"
if [[ ! -L "$CURRENT" && -f "$BOOT_API" ]]; then
  BOOT_SHA="bootstrap-$(sha256sum "$BOOT_API" | awk '{print $1}' | cut -c1-12)"
  BOOT_DIR="/var/lib/capy/releases/staging/${BOOT_SHA}"
  if [[ ! -f "${BOOT_DIR}/.capy-release-complete" ]]; then
    install -d -m 0750 "${BOOT_DIR}/artifacts/api-server" "${BOOT_DIR}/artifacts/bank-game/dist/public"
    cp -a /opt/capy/staging/artifacts/api-server/dist "${BOOT_DIR}/artifacts/api-server/"
    cp -a /opt/capy/staging/artifacts/bank-game/dist/public/." "${BOOT_DIR}/artifacts/bank-game/dist/public/"
    echo '{"protocol":"CAPY_ARTIFACT_V1","git_sha_full":"0000000000000000000000000000000000000000","note":"bootstrap"}' \
      >"${BOOT_DIR}/capy-manifest.json"
    touch "${BOOT_DIR}/.capy-release-complete"
    PYTHONPATH=$CAPY_LIB/lib python3 -c "from release_acl import apply_staging_release_acls; from pathlib import Path; apply_staging_release_acls(Path('${BOOT_DIR}'))"
  fi
  ln -sfn "$BOOT_DIR" "${CURRENT}.bootstrap"
  mv -Tf "${CURRENT}.bootstrap" "$CURRENT"
fi

for path in /var/lib/capy /var/lib/capy/staging /var/lib/capy/releases /var/lib/capy/releases/staging; do
  setfacl -m u:www-data:--x "$path" 2>/dev/null || true
done
if [[ -L $CURRENT ]]; then
  PUBLIC="$(readlink -f "$CURRENT")/artifacts/bank-game/dist/public"
  [[ -d "$PUBLIC" ]] && setfacl -R -m u:www-data:rX "$PUBLIC" 2>/dev/null || true
fi

install -d -m 0755 /etc/ssh/capy
LEGACY_KEYS=/etc/ssh/capy/authorized_keys
STAGING_KEYS=/etc/ssh/capy/authorized_keys_staging
if [[ -f $LEGACY_KEYS && ! -s $STAGING_KEYS ]]; then
  : >"$STAGING_KEYS"
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "${line// }" || "$line" =~ ^# ]] && continue
    if [[ "$line" =~ staging|CAPY_STAGING|STAGING ]]; then
      pub="${line#restrict*,* }"
      pub="${pub#*command=* }"
      echo "$pub" >>"$STAGING_KEYS"
    fi
  done <"$LEGACY_KEYS"
fi
touch "$STAGING_KEYS"
chown root:root "$STAGING_KEYS"
chmod 0640 "$STAGING_KEYS"
install -m 0644 "$REPO_ROOT/deploy/server/sshd/90-capy-deploy-staging.conf" /etc/ssh/sshd_config.d/90-capy-deploy-staging.conf
install -m 0440 "$REPO_ROOT/deploy/server/sudoers/99-capy-deploy-staging" /etc/sudoers.d/99-capy-deploy-staging
visudo -cf /etc/sudoers.d/99-capy-deploy-staging

cat >"$BACKUP/rollback.sh" <<ROLL
#!/bin/bash
set -euo pipefail
[[ -d "$BACKUP/libexec-capy" ]] && cp -a "$BACKUP/libexec-capy" "$CAPY_LIB"
[[ -f "$BACKUP/authorized_keys" ]] && cp -a "$BACKUP/authorized_keys" /etc/ssh/capy/authorized_keys
[[ -f "$BACKUP/authorized_keys_staging" ]] && cp -a "$BACKUP/authorized_keys_staging" /etc/ssh/capy/authorized_keys_staging
[[ -f "$BACKUP/90-capy-deploy-staging.conf" ]] && cp -a "$BACKUP/90-capy-deploy-staging.conf" /etc/ssh/sshd_config.d/90-capy-deploy-staging.conf
[[ -f "$BACKUP/99-capy-deploy-staging" ]] && cp -a "$BACKUP/99-capy-deploy-staging" /etc/sudoers.d/99-capy-deploy-staging
sshd -t && (systemctl reload ssh || systemctl reload sshd)
echo "restored from $BACKUP"
ROLL
chmod 0755 "$BACKUP/rollback.sh"

sshd -t
systemctl reload ssh 2>/dev/null || systemctl reload sshd

echo "Staging install complete. Backups: $BACKUP (run rollback.sh to restore)."
echo "Set CAPY_SSH_USER=capy-deploy-staging. Migrate systemd/nginx to /var/lib/capy/staging/current before first deploy."
echo "Populate $STAGING_KEYS with staging public keys if migration found none."