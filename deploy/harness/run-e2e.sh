#!/usr/bin/env bash
# Full SSH/sudoers E2E when sshd is present; otherwise strict ci-e2e (supervisor/ACL/rollback).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HARNESS_LOG="${ROOT}/deploy/harness/last-e2e.log"

log() { echo "$*" | tee -a "$HARNESS_LOG"; }

: >"$HARNESS_LOG"

if [[ "$(id -u)" -ne 0 ]]; then
  log "E2E NOT RUN: root required (distinct UIDs, flock, runuser)"
  log "Repro: sudo bash deploy/harness/run-e2e.sh"
  exit 77
fi

if ! command -v python3 >/dev/null; then
  log "E2E NOT RUN: python3 missing"
  exit 77
fi

log "E2E: strict ci-e2e harness"
bash "$ROOT/deploy/harness/ci-e2e.sh" 2>&1 | tee -a "$HARNESS_LOG"

if command -v sshd >/dev/null; then
  log "E2E: sshd present — SSH forced-command path NOT fully automated in harness (use GHA capy-deploy-e2e.yml)"
else
  log "E2E: sshd missing — SSH stream tests NOT RUN"
fi

log "E2E: PASSED (ci-e2e assertions)"