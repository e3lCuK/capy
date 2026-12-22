#!/usr/bin/env bash
# Build a bounded release archive for Capy deploy (run from repository root).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT_DIR="${1:-$ROOT/capy-artifact}"
mkdir -p "$OUT_DIR"

GIT_SHA_FULL="$(git -C "$ROOT" rev-parse HEAD)"
GIT_SHA_SHORT="$(git -C "$ROOT" rev-parse --short HEAD)"

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$STAGE/artifacts/api-server" "$STAGE/artifacts/bank-game/dist/public"

cp -a "$ROOT/artifacts/api-server/dist" "$STAGE/artifacts/api-server/"
cp -a "$ROOT/artifacts/bank-game/dist/public/." "$STAGE/artifacts/bank-game/dist/public/"

cat >"$STAGE/artifacts/api-server/dist/capy-build.json" <<JSON
{
  "protocol": "CAPY_BUILD_V1",
  "git_sha_full": "${GIT_SHA_FULL}",
  "git_sha_short": "${GIT_SHA_SHORT}"
}
JSON

cat >"$STAGE/capy-manifest.json" <<JSON
{
  "protocol": "CAPY_ARTIFACT_V1",
  "git_sha_full": "${GIT_SHA_FULL}",
  "git_sha_short": "${GIT_SHA_SHORT}",
  "api_entry": "artifacts/api-server/dist/index.mjs",
  "web_root": "artifacts/bank-game/dist/public"
}
JSON

tar -C "$STAGE" -cf "$OUT_DIR/capy-release.tar" \
  capy-manifest.json \
  artifacts

ARCHIVE_PATH="$OUT_DIR/capy-release.tar"
SHA256="$(sha256sum "$ARCHIVE_PATH" | awk '{print $1}')"
SIZE_BYTES="$(stat -c%s "$ARCHIVE_PATH")"

cat >"$OUT_DIR/capy-release.meta.json" <<JSON
{
  "git_sha_full": "${GIT_SHA_FULL}",
  "git_sha_short": "${GIT_SHA_SHORT}",
  "sha256": "${SHA256}",
  "size_bytes": ${SIZE_BYTES}
}
JSON

echo "git_sha_full=${GIT_SHA_FULL}"
echo "sha256=${SHA256}"
echo "size_bytes=${SIZE_BYTES}"
echo "archive=${ARCHIVE_PATH}"