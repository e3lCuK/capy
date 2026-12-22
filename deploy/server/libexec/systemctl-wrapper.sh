#!/usr/bin/env bash
# Thin wrapper so tests can mock systemctl via PATH.
set -euo pipefail
cmd="${1:?}"
unit="${2:?}"
if [[ -n "${CAPY_MOCK_SYSTEMCTL:-}" ]]; then
  exec "${CAPY_MOCK_SYSTEMCTL}" "$cmd" "$unit"
fi
exec systemctl "$cmd" "$unit"