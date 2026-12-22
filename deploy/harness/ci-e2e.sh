#!/usr/bin/env bash
# Strict disposable E2E — exits non-zero on any failed assertion.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PREFIX="${CAPY_E2E_PREFIX:-/tmp/capy-ci-e2e-$$}"
LIB="$PREFIX/libexec/capy"
LOG="${ROOT}/deploy/harness/last-ci-e2e.log"
: >"$LOG"

log() { echo "$*" | tee -a "$LOG"; }
fail() { log "ASSERT FAIL: $*"; tail -n 150 "$LOG" >&2; exit 1; }

[[ "$(id -u)" -eq 0 ]] || fail "root required"
for bin in python3 setfacl runuser flock; do
  command -v "$bin" >/dev/null || fail "missing dependency: $bin (install acl package)"
done

groupadd -f capy-e2e-staging 2>/dev/null || true
if ! id capy-e2e-staging &>/dev/null; then
  useradd --system -g capy-e2e-staging -s /usr/sbin/nologin capy-e2e-staging
fi
if ! id capy-extract-e2e-staging &>/dev/null; then
  useradd --system -s /usr/sbin/nologin capy-extract-e2e-staging
fi

rm -rf "$PREFIX"
install -d -m 0755 "$PREFIX/bin" "$LIB"/{lib,libexec}
install -d -m 0700 "$PREFIX/capy-deploy/staging"
install -d -m 0755 "$PREFIX/releases/staging" "$PREFIX/staging"

for p in "$PREFIX" "$PREFIX/staging" "$PREFIX/releases" "$PREFIX/releases/staging"; do
  setfacl -m u:capy-e2e-staging:--x "$p" 2>/dev/null || true
  setfacl -m u:www-data:--x "$p" 2>/dev/null || true
done

cat >"$PREFIX/bin/systemctl" <<'EOF'
#!/bin/sh
exit 0
EOF
cat >"$PREFIX/bin/curl" <<EOF
#!/bin/bash
if echo "\$*" | grep -q /api/version; then
  cur="$PREFIX/staging/current"
  if [[ -L "\$cur" ]]; then
    man="\$(readlink -f "\$cur")/capy-manifest.json"
    python3 -c "import json; d=json.load(open('\$man')); print(json.dumps({'status':'ok','git_sha_full':d.get('git_sha_full'),'git_sha_short':d.get('git_sha_short')}))" 2>/dev/null || echo '{"status":"ok","git_sha_full":"0000000000000000000000000000000000000000"}'
  else
    echo '{"status":"ok"}'
  fi
elif echo "\$*" | grep -q /api; then
  echo '{"status":"ok"}'
else
  exec /usr/bin/curl "\$@"
fi
exit 0
EOF
chmod 0755 "$PREFIX/bin/systemctl" "$PREFIX/bin/curl"
ORIGINAL_PATH="$PATH"
export PATH="$PREFIX/bin:$PATH"

cp -a "$ROOT/deploy/server/lib/"*.py "$LIB/lib/"
cp "$ROOT/deploy/server/libexec/supervisor-staging" "$ROOT/deploy/server/libexec/activate-staging.sh" \
  "$ROOT/deploy/server/libexec/health-check.sh" \
  "$ROOT/deploy/server/libexec/verify-running-sha.sh" \
  "$ROOT/deploy/server/libexec/prune-releases-staging.sh" "$LIB/libexec/"

for f in "$LIB/lib/"*.py; do
  sed -i "s|capy-staging|capy-e2e-staging|g" "$f"
  sed -i "s|capy-extract-staging|capy-extract-e2e-staging|g" "$f"
  sed -i "s|/var/lib/capy/releases/staging|${PREFIX}/releases/staging|g" "$f"
  sed -i "s|/var/lib/capy/staging|${PREFIX}/staging|g" "$f"
  sed -i "s|/var/lib/capy|${PREFIX}/var-lib-capy|g" "$f"
done
install -d -m 0755 "$PREFIX/var-lib-capy/staging" "$PREFIX/var-lib-capy/releases/staging"
setfacl -m u:capy-e2e-staging:--x "$PREFIX/var-lib-capy" "$PREFIX/var-lib-capy/staging" \
  "$PREFIX/var-lib-capy/releases" "$PREFIX/var-lib-capy/releases/staging" 2>/dev/null || true

sed -i "s|/usr/local/libexec/capy|${LIB}|g" "$LIB/lib/supervisor_staging.py" "$LIB/libexec/"*
sed -i "s|/var/lib/capy/releases/staging|${PREFIX}/releases/staging|g" "$LIB/libexec/"*
sed -i "s|/var/lib/capy/staging|${PREFIX}/staging|g" "$LIB/libexec/"*
sed -i "s|capy-staging-api|capy-e2e-fake-api|g" "$LIB/libexec/activate-staging.sh"
sed -i "s|capy-staging|capy-e2e-staging|g" "$LIB/libexec/activate-staging.sh"
cp "$LIB/libexec/supervisor-staging" "$LIB/libexec/supervisor-staging.harness"
sed -i "s|/usr/local/libexec/capy|${LIB}|g" "$LIB/libexec/supervisor-staging.harness"
sed -i "s|/var/lib/capy-deploy/staging|${PREFIX}/capy-deploy/staging|g" "$LIB/libexec/supervisor-staging.harness"
chmod 0755 "$LIB/libexec/"*

stream_payload() {
  local art="$1"
  local meta="$art/capy-release.meta.json"
  local sha git size
  sha=$(python3 -c "import json;print(json.load(open('$meta'))['sha256'])")
  git=$(python3 -c "import json;print(json.load(open('$meta'))['git_sha_full'])")
  size=$(python3 -c "import json;print(json.load(open('$meta'))['size_bytes'])")
  printf 'CAPY_DEPLOY_V1\n'
  printf 'target=staging\n'
  printf 'git_sha=%s\n' "$git"
  printf 'sha256=%s\n' "$sha"
  printf 'size=%s\n\n' "$size"
  cat "$art/capy-release.tar"
}

log "ci-e2e: package artifact"
ART="$PREFIX/art"
mkdir -p "$ART"
bash "$ROOT/deploy/ci/package-artifact.sh" "$ART" >>"$LOG" 2>&1
META="$ART/capy-release.meta.json"
GIT=$(python3 -c "import json;print(json.load(open('$META'))['git_sha_full'])")

log "ci-e2e: deploy via supervisor (stdin extract)"
PYTHONPATH="$LIB/lib" \
  stream_payload "$ART" | python3 "$LIB/lib/supervisor_staging.py" >>"$LOG" 2>&1 || {
    find "$PREFIX" -name index.mjs -exec namei -l {} \; >>"$LOG" 2>&1
    getfacl -p "$PREFIX" "$PREFIX/releases" "$PREFIX/releases/staging" >>"$LOG" 2>&1
    fail "deploy supervisor failed"
  }

[[ -L "$PREFIX/staging/current" ]] || fail "current symlink missing"
REL="$(readlink -f "$PREFIX/staging/current")"
[[ -f "$REL/artifacts/api-server/dist/index.mjs" ]] || fail "api artifact missing"
PYTHONPATH="$LIB/lib" python3 -c "from release_acl import verify_staging_release_access; from pathlib import Path; verify_staging_release_access(Path('$REL'))" >>"$LOG" 2>&1 || fail "ACL verify failed"

log "ci-e2e: idempotent redeploy while active"
PYTHONPATH="$LIB/lib" \
  stream_payload "$ART" | python3 "$LIB/lib/supervisor_staging.py" >>"$LOG" 2>&1 || fail "idempotent deploy failed"

log "ci-e2e: duplicate SHA rejected when not active"
rm -f "$PREFIX/staging/current"
set +e
PYTHONPATH="$LIB/lib" \
  stream_payload "$ART" | python3 "$LIB/lib/supervisor_staging.py" >>"$LOG" 2>&1
dup_rc=$?
set -e
[[ "$dup_rc" -ne 0 ]] || fail "duplicate SHA should fail when not active"
ln -sfn "$REL" "$PREFIX/staging/current"

log "ci-e2e: wrong role rejected"
set +e
SHA=$(python3 -c "import json;print(json.load(open('$META'))['sha256'])")
SIZE=$(python3 -c "import json;print(json.load(open('$META'))['size_bytes'])")
{ printf 'CAPY_DEPLOY_V1\ntarget=production\ngit_sha=%s\nsha256=%s\nsize=%s\n\n' "$GIT" "$SHA" "$SIZE"; cat "$ART/capy-release.tar"; } \
  | PYTHONPATH="$LIB/lib" python3 "$LIB/lib/supervisor_staging.py" >>"$LOG" 2>&1
[[ $? -ne 0 ]] || fail "wrong role should fail"
set -e

log "ci-e2e: truncated stream rejected"
set +e
{ printf 'CAPY_DEPLOY_V1\ntarget=staging\ngit_sha=%s\nsha256=%s\nsize=99999999\n\n' "$GIT" "$SHA"; } \
  | PYTHONPATH="$LIB/lib" python3 "$LIB/lib/supervisor_staging.py" >>"$LOG" 2>&1
[[ $? -ne 0 ]] || fail "truncated should fail"
set -e

log "ci-e2e: deploy.lock concurrency (flock in supervisor wrapper)"
LOCK="$PREFIX/capy-deploy/staging/deploy.lock"
(
  exec 9>"$LOCK"
  flock -n 9 || exit 1
  sleep 120
) &
holder=$!
sleep 0.3
set +e
PYTHONPATH="$LIB/lib" \
  stream_payload "$ART" | "$LIB/libexec/supervisor-staging.harness" >>"$LOG" 2>&1
lock_rc=$?
set -e
kill "$holder" 2>/dev/null || true
wait "$holder" 2>/dev/null || true
[[ "$lock_rc" -ne 0 ]] || fail "second deploy should fail while lock held"

log "ci-e2e: malicious tar rejected"
EVIL="$PREFIX/evil.tar"
WORKDIR="$PREFIX/evil-work"
mkdir -p "$WORKDIR"
echo x >"$WORKDIR/payload"
tar -cf "$EVIL" -C "$WORKDIR" --transform 's,^,artifacts/../../../tmp/,' payload
EVIL_SHA=$(sha256sum "$EVIL" | awk '{print $1}')
set +e
python3 "$LIB/lib/safe_extract.py" --archive "$EVIL" --dest "$PREFIX/evil-out" \
  --expected-sha256 "$EVIL_SHA" --expected-git-sha "$(printf '%040d' 0)" >>"$LOG" 2>&1
[[ $? -ne 0 ]] || fail "malicious tar must not extract"
set -e

log "ci-e2e: manual rollback to known release"
PYTHONPATH="$LIB/lib" bash -c "
{
  printf 'CAPY_ROLLBACK_V1\n'
  printf 'target=staging\n'
  printf 'git_sha=${GIT}\n\n'
} | python3 '$LIB/lib/supervisor_staging.py'
" >>"$LOG" 2>&1 || fail "rollback failed"
[[ "$(readlink -f "$PREFIX/staging/current")" == "$REL" ]] || fail "rollback did not point current at release"

log "ci-e2e: activate restart failure rolls back pointer"
PREV_REL="$REL"
FAKE_SHA="$(printf '%040d' 1)"
FAKE_DIR="$PREFIX/releases/staging/$FAKE_SHA"
cp -a "$PREV_REL" "$FAKE_DIR"
python3 - "$FAKE_DIR/capy-manifest.json" "$FAKE_SHA" <<'PY'
import json, sys
p, sha = sys.argv[1], sys.argv[2]
d = json.load(open(p, encoding="utf-8"))
d["git_sha_full"] = sha
json.dump(d, open(p, "w", encoding="utf-8"))
PY
cat >"$PREFIX/bin/systemctl" <<'EOF'
#!/bin/sh
if [ "$1" = restart ]; then exit 1; fi
exit 0
EOF
chmod 0755 "$PREFIX/bin/systemctl"
set +e
"$LIB/libexec/activate-staging.sh" "$FAKE_DIR" "$FAKE_SHA" >>"$LOG" 2>&1
act_rc=$?
set -e
[[ "$act_rc" -ne 0 ]] || fail "activate with failing restart should fail"
[[ "$(readlink -f "$PREFIX/staging/current")" == "$PREV_REL" ]] || fail "pointer not restored after failed activate"
cat >"$PREFIX/bin/systemctl" <<'EOF'
#!/bin/sh
exit 0
EOF

log "ci-e2e: activation failure retains sealed release tree"
FAKE2_SHA="$(printf '%040d' 2)"
FAKE2_DIR="$PREFIX/releases/staging/$FAKE2_SHA"
cp -a "$REL" "$FAKE2_DIR"
python3 - "$FAKE2_DIR/capy-manifest.json" "$FAKE2_SHA" <<'PY'
import json, sys
p, sha = sys.argv[1], sys.argv[2]
d = json.load(open(p, encoding="utf-8"))
d["git_sha_full"] = sha
json.dump(d, open(p, "w", encoding="utf-8"))
PY
BEFORE_CUR="$REL"
cat >"$PREFIX/bin/systemctl" <<'EOF'
#!/bin/sh
if [ "$1" = restart ]; then exit 1; fi
exit 0
EOF
set +e
"$LIB/libexec/activate-staging.sh" "$FAKE2_DIR" "$FAKE2_SHA" >>"$LOG" 2>&1
set -e
[[ -d "$BEFORE_CUR" ]] || fail "active release dir removed"
[[ -d "$FAKE2_DIR" ]] || fail "failed target release removed"
[[ "$(readlink -f "$PREFIX/staging/current")" == "$BEFORE_CUR" ]] || fail "current not preserved after failed activate"

if [[ "${CAPY_E2E_SKIP_LIVE:-}" != "1" ]]; then
  export PATH="$ORIGINAL_PATH"
  hash -r
  log "ci-e2e: live sshd/sudoers/systemd/http"
  CAPY_E2E_PREFIX="$PREFIX" CAPY_ART_DIR="$ART" bash "$ROOT/deploy/harness/ci-e2e-live.sh" >>"$LOG" 2>&1 || fail "live e2e failed"
else
  log "ci-e2e: live tests SKIPPED (CAPY_E2E_SKIP_LIVE=1)"
fi

log "ci-e2e: ALL PASSED"