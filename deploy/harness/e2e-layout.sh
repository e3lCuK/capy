#!/usr/bin/env bash
# Production-shaped capy paths under a disposable PREFIX (single tree, no split releases roots).
set -euo pipefail

: "${CAPY_E2E_PREFIX:?CAPY_E2E_PREFIX required}"
CAPY_ROOT="${CAPY_E2E_PREFIX}/var-lib-capy"

install -d -m 0755 \
  "$CAPY_ROOT" \
  "$CAPY_ROOT/staging" \
  "$CAPY_ROOT/releases" \
  "$CAPY_ROOT/releases/staging"

install -d -m 0700 "${CAPY_E2E_PREFIX}/capy-deploy/staging"

e2e_apply_traverse_acls() {
  local user="$1"
  for p in "$CAPY_E2E_PREFIX" "$CAPY_ROOT" "$CAPY_ROOT/staging" "$CAPY_ROOT/releases" "$CAPY_ROOT/releases/staging"; do
    setfacl -m "u:${user}:--x" "$p"
  done
  setfacl -m "u:www-data:--x" "$CAPY_E2E_PREFIX" "$CAPY_ROOT" "$CAPY_ROOT/staging" \
    "$CAPY_ROOT/releases" "$CAPY_ROOT/releases/staging"
}

patch_capy_paths() {
  local file="$1"
  sed -i "s|/var/lib/capy-deploy/staging|${CAPY_E2E_PREFIX}/capy-deploy/staging|g" "$file"
  sed -i "s|/var/lib/capy/releases/staging|${CAPY_ROOT}/releases/staging|g" "$file"
  sed -i "s|/var/lib/capy/staging|${CAPY_ROOT}/staging|g" "$file"
  sed -i "s|/var/lib/capy/releases|${CAPY_ROOT}/releases|g" "$file"
  sed -i "s|/var/lib/capy/|${CAPY_ROOT}/|g" "$file"
}

patch_capy_paths_production() {
  local file="$1"
  local prod_root="$2"
  local prod_prefix="${3:-}"
  if [[ -n "$prod_prefix" ]]; then
    sed -i "s|/var/lib/capy-deploy/production|${prod_prefix}/capy-deploy/production|g" "$file"
  fi
  sed -i "s|/var/lib/capy/releases/production|${prod_root}/releases/production|g" "$file"
  sed -i "s|/var/lib/capy/production|${prod_root}/production|g" "$file"
  sed -i "s|/var/lib/capy/releases|${prod_root}/releases|g" "$file"
  sed -i "s|/var/lib/capy/|${prod_root}/|g" "$file"
}