#!/usr/bin/env bash
# Capy deploy server installation (review on staging before production cutover).
# Run as root on Ubuntu 24.04 x86_64. Does not modify Rostok :8080.
set -euo pipefail

CAPY_LIBEXEC="/usr/local/libexec/capy"
REPO_ROOT="${1:-}"
if [[ -z "$REPO_ROOT" || ! -d "$REPO_ROOT/deploy/server" ]]; then
  echo "usage: install.sh /path/to/capy-checkout" >&2
  exit 1
fi

for bin in jq tar flock curl sudo setfacl systemctl; do
  command -v "$bin" >/dev/null || {
    echo "missing required command: $bin" >&2
    exit 1
  }
done

install -d -m 0755 "$CAPY_LIBEXEC"/{libexec,lib}

install -m 0755 "$REPO_ROOT/deploy/server/libexec/"* "$CAPY_LIBEXEC/libexec/"
install -m 0644 "$REPO_ROOT/deploy/server/lib/"* "$CAPY_LIBEXEC/lib/"
install -m 0755 "$CAPY_LIBEXEC/lib/"*.mjs

# Runtime directories (preserve live layout).
install -d -m 0750 -o capy -g capy /opt/capy/prod/releases
install -d -m 0750 -o capy-staging -g capy-staging /opt/capy/staging/releases
chown root:capy /etc/capy/prod.env
chown root:capy-staging /etc/capy/staging.env
chmod 0640 /etc/capy/prod.env /etc/capy/staging.env

# Traverse for nginx / staging service without broad read on secrets.
setfacl -m u:www-data:--x /opt/capy || true
setfacl -m u:capy-staging:--x /opt/capy || true
setfacl -R -m u:www-data:rx /opt/capy/prod/current/artifacts/bank-game/dist/public 2>/dev/null || true
setfacl -R -m u:www-data:rx /opt/capy/staging/current/artifacts/bank-game/dist/public 2>/dev/null || true

mkdir -p /etc/ssh/capy
chmod 0755 /etc/ssh/capy
cat >/etc/ssh/capy/sshd-capy-deploy.conf <<'SSHD'
Match User capy-deploy
  AuthorizedKeysFile /etc/ssh/capy/authorized_keys
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  PermitTTY no
  AllowTcpForwarding no
  X11Forwarding no
  PermitOpen none
SSHD

if ! grep -q 'Include /etc/ssh/capy/sshd-capy-deploy.conf' /etc/ssh/sshd_config 2>/dev/null; then
  printf '\nInclude /etc/ssh/capy/sshd-capy-deploy.conf\n' >> /etc/ssh/sshd_config
fi

cat <<'KEYS' >/etc/ssh/capy/authorized_keys.example
# Staging key — forced command only (no shell):
# restrict,command="/usr/local/libexec/capy/libexec/staging-entry" ssh-ed25519 AAAA... staging-deploy
# Production key — separate forced command:
# restrict,command="/usr/local/libexec/capy/libexec/production-entry" ssh-ed25519 AAAA... production-deploy
KEYS
chmod 0644 /etc/ssh/capy/authorized_keys.example

echo "Capy libexec installed to ${CAPY_LIBEXEC}."
echo "Next: install staging/production public keys into /etc/ssh/capy/authorized_keys, then reload ssh."
echo "Rollback install: rm -rf ${CAPY_LIBEXEC} and remove sshd Include line."