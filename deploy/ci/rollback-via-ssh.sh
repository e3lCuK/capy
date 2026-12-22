#!/usr/bin/env bash
set -euo pipefail
TARGET="${1:?staging|production}"
GIT_SHA="${2:?40-char sha}"
HOST="${3:?}"
USER="${4:?}"
KEY_FILE="${5:?}"

KNOWN_HOSTS_LINE='193.124.47.127 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOvkDgEhAkYVGcU5nDdEgD4yDvB3FVrpJ2yySO92KupU'
if ! printf '%s' "$GIT_SHA" | grep -Eq '^[a-f0-9]{40}$'; then
  echo "invalid git_sha" >&2
  exit 1
fi

install -m 700 -d ~/.ssh/capy-deploy
printf '%s\n' "$KNOWN_HOSTS_LINE" > ~/.ssh/capy-deploy/known_hosts
cp "$KEY_FILE" ~/.ssh/capy-deploy/id_ed25519
chmod 600 ~/.ssh/capy-deploy/known_hosts ~/.ssh/capy-deploy/id_ed25519

{
  printf 'CAPY_ROLLBACK_V1\n'
  printf 'target=%s\n' "$TARGET"
  printf 'git_sha=%s\n\n' "$GIT_SHA"
} | ssh -T -i ~/.ssh/capy-deploy/id_ed25519 -o IdentitiesOnly=yes -o BatchMode=yes \
  -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$HOME/.ssh/capy-deploy/known_hosts" \
  "${USER}@${HOST}"

echo "rollback_ssh_ok target=${TARGET} git_sha=${GIT_SHA}"