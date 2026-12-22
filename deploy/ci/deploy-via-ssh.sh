#!/usr/bin/env bash
# Upload a Capy release archive through the forced-command SSH entry (no remote shell).
set -euo pipefail

TARGET="${1:?usage: deploy-via-ssh.sh <staging|production> <archive.tar> <host> <user> <key-file>}"
ARCHIVE="${2:?archive path}"
HOST="${3:?host}"
USER="${4:?user}"
KEY_FILE="${5:?key file}"

META="$(dirname "$ARCHIVE")/capy-release.meta.json"
if [[ ! -f "$META" ]]; then
  echo "missing metadata: $META" >&2
  exit 1
fi

SHA256="$(jq -r .sha256 "$META")"
GIT_SHA="$(jq -r .git_sha_full "$META")"
SIZE_BYTES="$(jq -r .size_bytes "$META")"

KNOWN_HOSTS_LINE='193.124.47.127 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOvkDgEhAkYVGcU5nDdEgD4yDvB3FVrpJ2yySO92KupU'

install -m 700 -d ~/.ssh/capy-deploy
printf '%s\n' "$KNOWN_HOSTS_LINE" > ~/.ssh/capy-deploy/known_hosts
chmod 600 ~/.ssh/capy-deploy/known_hosts
cp "$KEY_FILE" ~/.ssh/capy-deploy/id_ed25519
chmod 600 ~/.ssh/capy-deploy/id_ed25519

SSH_OPTS=(
  -i ~/.ssh/capy-deploy/id_ed25519
  -o IdentitiesOnly=yes
  -o BatchMode=yes
  -o StrictHostKeyChecking=yes
  -o UserKnownHostsFile="$HOME/.ssh/capy-deploy/known_hosts"
)

{
  printf '%s\n' "CAPY_DEPLOY_V1"
  printf '%s\n' "target=${TARGET}"
  printf '%s\n' "git_sha=${GIT_SHA}"
  printf '%s\n' "sha256=${SHA256}"
  printf '%s\n' "size=${SIZE_BYTES}"
  printf '\n'
  cat "$ARCHIVE"
} | ssh -T "${SSH_OPTS[@]}" "${USER}@${HOST}"

echo "deploy_ssh_stream_ok target=${TARGET} git_sha=${GIT_SHA}"