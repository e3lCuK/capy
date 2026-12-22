# Capy CI/CD report (targeted fixes)

## Commit

`3d80090` (branch `cursor/ci-cd-infrastructure-setup-b93a`)

## Changes (from `d77a855`)

1. **ACL fail-closed** — `setfacl` errors raise `ReleaseAclError`; `verify_staging_release_access` / production deny `www-data` read of API; seal aborts on verify failure.
2. **Retention** — `release_paths.py`; supervisors remove only incomplete non-protected dirs; prune is best-effort under `flock`, never touches `current`/`previous`.
3. **Framing** — single `MAX_STREAM_SECONDS` (630s) deadline for header, payload digest, and EOF; `read_first_line` timed.
4. **Running SHA** — `capy-build.json` in package; `/api/version` returns `git_sha_full`; `verify-running-sha.sh` + `health-check.sh` optional expected SHA after activate/rollback.
5. **E2E** — workflow runs reusable `capy-build` (Postgres smoke), builds artifacts, then `ci-e2e.sh` + `ci-e2e-live.sh` (sshd ForceCommand, sudoers, systemd, HTTP) when `DATABASE_URL` set; `CAPY_E2E_SKIP_LIVE=1` for protocol-only runs.

## Tests executed (agent VM)

### `pnpm --filter @workspace/capy-deploy test`

```
Test Files  4 passed (4)
     Tests  13 passed (13)
Python: 5 passed (framing + release_paths)
```

Log: `/tmp/capy-deploy-test.log`

### `sudo CAPY_E2E_SKIP_LIVE=1 bash deploy/harness/ci-e2e.sh`

```
ci-e2e: ALL PASSED
exit=0
```

Log: `/tmp/capy-ci-e2e.log`

### `sudo bash deploy/harness/ci-e2e-live.sh`

**NOT RUN** — no `DATABASE_URL` on agent VM.

### GHA `capy-deploy-e2e.yml`

**NOT RUN** from agent — triggers on push to branch; includes `capy-build` Postgres smoke + live harness.

## Outstanding

- Operator install/migration on real hosts (`deploy/OPERATOR_MIGRATION.md`).
- Confirm GHA e2e + live sshd/systemd job green after push.
- Host-level production approval gates unchanged.