#!/usr/bin/env bash
set -euo pipefail
DIR="${1:?}"
META="$DIR/capy-release.meta.json"
TAR="$DIR/capy-release.tar"
EXPECTED_SHA="${2:?full git sha}"

SHA_META="$(jq -r .git_sha_full "$META")"
SHA256_META="$(jq -r .sha256 "$META")"
[[ "$SHA_META" == "$EXPECTED_SHA" ]] || {
  echo "meta git_sha mismatch" >&2
  exit 1
}
printf '%s  %s\n' "$SHA256_META" "$TAR" | sha256sum -c - >/dev/null
echo "artifact_provenance_ok"