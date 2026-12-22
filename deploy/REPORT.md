# Capy CI/CD report (review 3)

## Commit

`6155ee262633dfa713d47c2218eb07048ba97808`

## Design status

**Not production-ready.** Staging-only install; operator must complete install block, systemd/nginx migration, and root E2E on a host with `sshd` + `python3`.

## Tests executed on agent VM

### `pnpm --filter @workspace/capy-deploy test`

```
Test Files  2 passed (2)
     Tests  13 passed (13)
Ran 3 tests — OK (python framing)
```

Full log: agent run captured in `/tmp/capy-deploy-test.log` (vitest + unittest).

### `bash deploy/harness/run-e2e.sh` (non-root)

```
E2E NOT RUN: root required for distinct UIDs, sudoers, sshd fixture
exit 77
```

### `sudo bash deploy/harness/run-e2e.sh`

```
E2E NOT RUN: missing sshd or python3
exit 77
```

Full log: `/tmp/capy-e2e-root.log`

**Mandatory SSH/sudoers/UID E2E: NOT RUN** on this VM (no usable `sshd` in sudo PATH). Operator harness: `sudo bash deploy/harness/run-e2e.sh` on Ubuntu 24.04 server or disposable VM.

### Isolated API + Postgres

`verify-api-isolated.sh` **NOT RUN** locally (no Postgres). CI: `pnpm --filter @workspace/capy-deploy exec node ci/init-ci-postgres.mjs` then verify script.

## Remaining blockers

1. Operator staging install + `authorized_keys_staging` population.
2. systemd/nginx path migration before first deploy.
3. Root E2E harness on real host.
4. Production cutover (separate; staging install does not enable production sudoers).

## Prior test fix

`player-level.test.ts` uses `debug-reset.ts` instead of removed `debug.ts` (layout audit only).