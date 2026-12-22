# Capy CI/CD report (review blockers)

## Commit

`bc0fa8d` (branch `cursor/ci-cd-infrastructure-setup-b93a`)

## Blockers addressed (code)

| Area | Change |
|------|--------|
| Stdin extraction | `safe_extract.py --archive -`; supervisor pipes payload to `runuser … safe_extract.py` |
| Release ACLs | `release_acl.py` — root-owned releases, traverse `--x` chains, runtime/nginx least privilege |
| Rollback | `activate-*.sh` restart/health/read failures restore `previous`; empty-`PREV` rollback fixed; `CAPY_ROLLBACK_V1` + SSH rollback workflows |
| Production | `supervisor_production.py`, `install-production.sh`, separate sshd/sudoers, `activate-production.sh` |
| Provenance | `verify-artifact-provenance.sh` in staging/production deploy workflows |
| E2E | `deploy/harness/ci-e2e.sh`; GHA `capy-deploy-e2e.yml` (requires `acl`, passwordless `sudo`) |

## Tests on agent VM

### `pnpm --filter @workspace/capy-deploy test`

```
Test Files  4 passed (4)
     Tests  13 passed (13)
Python framing: 3 passed
```

Log: `/tmp/capy-deploy-test.log` (latest run).

### `sudo bash deploy/harness/ci-e2e.sh`

```
ci-e2e: ALL PASSED
exit=0
```

Log: `/tmp/capy-ci-e2e.log`, `deploy/harness/last-ci-e2e.log`.

### `sudo bash deploy/harness/run-e2e.sh`

Runs `ci-e2e.sh`; notes **SSHD forced-command path NOT fully automated** (operator/host review).

### Isolated API + Postgres

**NOT RUN** on agent VM. CI: `capy-build.yml` → `init-ci-postgres.mjs` + `verify-api-isolated.sh`.

## Outstanding (operator)

1. Run `install-staging.sh` / `install-production.sh` on target hosts (see `deploy/OPERATOR_MIGRATION.md`).
2. Migrate systemd (8082/8081) and nginx to `/var/lib/capy/*/current/...` before first CI deploy.
3. Populate staging/production authorized_keys; separate production secrets.
4. Confirm GHA `capy-deploy-e2e.yml` on branch (privileged job).
5. **Not production-ready** until live migration is approved and host-level sshd/sudoers review is complete.