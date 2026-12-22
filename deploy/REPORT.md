# Capy CI/CD report (cursor/ci-cd-infrastructure-setup-b93a)

Generated after local validation on the build agent VM. **No live SSH / server tests were performed.**

## Commit

`6eb968d46e5b8c4d647e7b193a53627cd1197356`

## Changed areas

- `.github/workflows/` — new Capy build/staging/production workflows; legacy `deploy.yml` hard-disabled
- `deploy/` — protocol, archive validation, CI scripts, server libexec, install script, vitest suite
- `pnpm-workspace.yaml` — `allowBuilds` for pnpm 11 while preserving `minimumReleaseAge`
- `package.json` — `packageManager`, `engines`, root `test` hook
- `CAPY_CI_CD.md` — operator documentation and installation block
- `.node-version` — Node 22.23.1 pin

## Local verification run

| Step | Result |
|------|--------|
| `pnpm install --frozen-lockfile` (pnpm 11.11.0) | pass (lockfile updated for `deploy/`) |
| `pnpm run typecheck` | pass |
| `pnpm --filter @workspace/capy-deploy test` | pass (11 tests) |
| `pnpm --filter @workspace/api-server test` | pass (after `player-level.test.ts` route file list fix) |
| `pnpm --filter @workspace/bank-game test` | pass |
| `pnpm -r --filter "./artifacts/**" run build` | pass |
| `deploy/ci/package-artifact.sh` | pass (`size_bytes≈17.9MB`) |
| `deploy/ci/verify-api-isolated.sh` | **not run on agent VM** (no local Postgres); executed in `capy-build.yml` |

## External runtime dependencies (summary)

- **Node.js 22.x** on server (systemd)
- **PostgreSQL** for API (`DATABASE_URL` in env files only on host)
- **nginx** for static frontend (existing vhosts)

No production credentials are read during the build job.

## Blockers / next steps

1. Human review of server `install.sh` and `authorized_keys` forced-command lines.
2. Create GitHub **staging** / **production** environments with required reviewers for production.
3. Set `CAPY_SSH_HOST`, `CAPY_SSH_USER`, `CAPY_SSH_KEY` per environment (production key must use `production-entry`).
4. Install libexec on server; migrate staging key `command=` from smoke echo to `staging-entry`.
5. Confirm systemd/nginx use `/opt/capy/*/current` if atomic releases should switch without manual sync.
6. First push to `staging` after secrets exist to exercise end-to-end deploy.

## Compatibility notes

- pnpm 11 requires `allowBuilds`; legacy `onlyBuiltDependencies` is retained for documentation only.
- Windows-only optional deps in root `package.json` remain for dev machines; Linux CI uses lockfile overrides excluding non-linux binaries.