#!/usr/bin/env bash
# Staging-only Capy deploy installation. Production identities are created locked down but
# production cutover is documented separately (CAPY_CI_CD.md).
set -euo pipefail

REPO_ROOT="${1:-}"
if [[ -z "$REPO_ROOT" || ! -d "$REPO_ROOT/deploy/server" ]]; then
  echo "usage: install-staging.sh /path/to/capy-checkout" >&2
  exit 1
fi

if [[ "$(id -u)" -ne 0 ]]; then
  echo "run as root" >&2
  exit 1
fi

CAPY_LIB="/usr/local/libexec/capy"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP="/root/capy-install-backup-${STAMP}"
mkdir -p "$BACKUP"

for bin in jq python3 tar flock curl sudo setfacl systemctl sshd; do
  command -v "$bin" >/dev/null || {
    echo "missing required command: $bin" >&2
    exit 1
  }
done

preflight() {
  sshd -t 2>/dev/null || sshd -t
  echo "preflight: sshd config OK before changes"
}

backup_ssh() {
  [[ -f /etc/ssh/capy/authorized_keys ]] && cp -a /etc/ssh/capy/authorized_keys "$BACKUP/"
  [[ -f /etc/ssh/capy/authorized_keys_staging ]] && cp -a /etc/ssh/capy/authorized_keys_staging "$BACKUP/"
  [[ -f /etc/ssh/sshd_config.d/90-capy-deploy.conf ]] && cp -a /etc/ssh/sshd_config.d/90-capy-deploy.conf "$BACKUP/"
}

rollback() {
  echo "ROLLBACK: restore from ${BACKUP} and reinstall prior libexec if saved" >&2
}

trap 'echo "install failed — backups in ${BACKUP}" >&2; exit 1' ERR

preflight
backup_ssh

for user in capy-deploy-staging capy-deploy-production capy-extract-staging capy-extract-production; do
  if ! id "$user" &>/dev/null; then
  useradd --system --home "/var/lib/${user}" --shell /usr/sbin/nologin "$user"
  fi
  install -d -m 0750 -o "$user" -g "$user" "/var/lib/${user}"
done

install -d -m 0755 "$CAPY_LIB"/{libexec,lib}
install -m 0755 "$REPO_ROOT/deploy/server/libexec/"* "$CAPY_LIB/libexec/"
install -m 0644 "$REPO_ROOT/deploy/server/lib/"* "$CAPY_LIB/lib/"
install -m 0755 "$CAPY_LIB/lib/"*.mjs "$CAPY_LIB/lib/safe_extract.py"

# Root-owned release hierarchy (not under runtime-owned /opt/capy).
install -d -m 0755 /var/lib/capy/releases/staging
install -d -m 0755 /var/lib/capy/staging
install -d -m 0755 /var/lib/capy/releases/production
install -d -m 0755 /var/lib/capy/production

install -d -m 0770 -o capy-deploy-staging -g capy-deploy-staging /var/spool/capy-deploy-staging
install -d -m 0770 -o capy-deploy-production -g capy-deploy-production /var/spool/capy-deploy-production
touch /var/spool/capy-deploy-staging/deploy.lock
touch /var/spool/capy-deploy-production/deploy.lock
chown capy-deploy-staging:capy-deploy-staging /var/spool/capy-deploy-staging/deploy.lock
chown capy-deploy-production:capy-deploy-production /var/spool/capy-deploy-production/deploy.lock
chmod 0660 /var/spool/capy-deploy-staging/deploy.lock /var/spool/capy-deploy-production/deploy.lock

# Bootstrap current from existing known-good staging tree under /opt/capy/staging.
BOOT_API="/opt/capy/staging/artifacts/api-server/dist/index.mjs"
if [[ -f "$BOOT_API" ]]; then
  BOOT_SHA="bootstrap-$(sha256sum "$BOOT_API" | awk '{print $1}' | cut -c1-12)"
  BOOT_DIR="/var/lib/capy/releases/staging/${BOOT_SHA}"
  if [[ ! -f "${BOOT_DIR}/.capy-release-complete" ]]; then
    install -d -m 0755 "${BOOT_DIR}/artifacts/api-server" "${BOOT_DIR}/artifacts/bank-game"
    cp -a /opt/capy/staging/artifacts/api-server/dist "${BOOT_DIR}/artifacts/api-server/"
    if [[ -d /opt/capy/staging/artifacts/bank-game/dist/public ]]; then
      cp -a /opt/capy/staging/artifacts/bank-game/dist "${BOOT_DIR}/artifacts/bank-game/"
    fi
    echo '{"protocol":"CAPY_ARTIFACT_V1","git_sha_full":"0000000000000000000000000000000000000000","note":"bootstrap"}' \
      >"${BOOT_DIR}/capy-manifest.json"
    touch "${BOOT_DIR}/.capy-release-complete"
    chmod -R a+rX,go-w "${BOOT_DIR}"
  fi
  ln -sfn "$BOOT_DIR" /var/lib/capy/staging/current
fi

# ACL: nginx traverse + public read only.
for path in /var/lib/capy /var/lib/capy/staging /var/lib/capy/releases /var/lib/capy/releases/staging; do
  setfacl -m u:www-data:--x "$path" || true
done
if [[ -L /var/lib/capy/staging/current ]]; then
  PUBLIC="$(readlink -f /var/lib/capy/staging/current)/artifacts/bank-game/dist/public"
  [[ -d "$PUBLIC" ]] && setfacl -R -m u:www-data:rx "$PUBLIC" || true
fi

install -d -m 0755 /etc/ssh/capy
install -m 0644 "$REPO_ROOT/deploy/server/sshd/90-capy-deploy.conf" /etc/ssh/sshd_config.d/90-capy-deploy.conf
if [[ -f /etc/ssh/capy/authorized_keys && ! -f /etc/ssh/capy/authorized_keys_staging ]]; then
  echo "# migrated $(date -u)" > /etc/ssh/capy/authorized_keys_staging
  grep -E 'staging|CAPY_STAGING|smoke' /etc/ssh/capy/authorized_keys >> /etc/ssh/capy/authorized_keys_staging || true
fi
install -m 0644 "$REPO_ROOT/deploy/server/sudoers/99-capy-deploy" /etc/sudoers.d/99-capy-deploy
visudo -cf /etc/sudoers.d/99-capy-deploy

sshd -t
systemctl reload ssh 2>/dev/null || systemctl reload sshd

echo "Installed staging libexec. Edit /etc/ssh/capy/authorized_keys_staging (restrict,command=${CAPY_LIB}/libexec/ssh-receiver-staging.sh)."
echo "GitHub staging secret CAPY_SSH_USER must be capy-deploy-staging."
echo "Backups: ${BACKUP}"
echo "Rollback: restore ${BACKUP}, remove ${CAPY_LIB}, rm /etc/ssh/sshd_config.d/90-capy-deploy.conf, reload ssh."