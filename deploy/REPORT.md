# Capy CI/CD report (review fixes)

## Commit

`16c26d5407c5ac144410e37c18f502bbc6c6cf42`

## Review fixes (summary)

- Separate SSH users `capy-deploy-staging` / `capy-deploy-production` with per-user `authorized_keys_*`, `sshd_config.d/90-capy-deploy.conf`, exact-path sudo supervisors.
- Receiver owns spool + lock; root supervisor + `capy-extract-*` Python extraction; releases under `/var/lib/capy/releases/*` (not `/opt/capy`).
- Atomic `current` switch **before** restart; rollback on restart/health failure.
- `safe_extract.py` replaces fragile tar awk validation; `package-artifact.sh` pins `dist/public` layout.
- Integration tests exercise real packaging, extraction, activation rollback (mock systemctl/curl).

## Tests run (agent VM)

```bash
pnpm --filter @workspace/capy-deploy test
```

| Result | Detail |
|--------|--------|
| **PASS** | 14 tests (unit + integration) |

```bash
bash deploy/ci/package-artifact.sh /tmp/capy-artifact
```

| Result | Detail |
|--------|--------|
| **PASS** | Archive ~17.9MB |

```bash
DATABASE_URL=... bash deploy/ci/verify-api-isolated.sh /tmp/capy-artifact
```

| Result | Detail |
|--------|--------|
| **NOT RUN** | No reachable Postgres on agent VM (`pg`/`docker` unavailable). GHA `capy-build.yml` uses `postgres:16-alpine` service + `deploy/ci/init-ci-postgres.mjs`. |

## GitHub secret changes

| Environment | `CAPY_SSH_USER` |
|-------------|-----------------|
| staging | `capy-deploy-staging` |
| production | `capy-deploy-production` |

Keys/host unchanged.

## Remaining blockers

1. Server staging install (`CAPY_CI_CD.md` block) + `authorized_keys_staging` forced command.
2. systemd/nginx paths → `/var/lib/capy/staging/current/...`.
3. Staging workflow first run after secrets updated.
4. Production cutover document only — do not enable production keys until ready.

## Prior `player-level.test.ts` fix

Route audit listed `debug.ts` which no longer exists; switched to `debug-reset.ts` so CI matches repository layout (not game logic).