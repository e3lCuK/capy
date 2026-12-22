# Capy CI/CD report

## Commit

`4623579` (branch `cursor/ci-cd-infrastructure-setup-b93a`)

## Fix summary (from `e86ff51`)

- **E2E ACL root cause:** harness used split paths (`$PREFIX/releases` vs `$PREFIX/var-lib-capy/releases`), so `release_acl` parent traverse ACLs did not cover real release directories. Fixed with production-shaped `deploy/harness/e2e-layout.sh` (`$PREFIX/var-lib-capy/...` only).
- **EOF framing:** `assert_clean_eof()` uses `select` + deadline instead of blocking `buf.read(1)`.
- **Live E2E:** real `curl`/`systemctl`; separate production tree (`$PREFIX-prod/var-lib-capy`) and identities; staging ssh forced-command unchanged in design.

## Tests (agent VM)

```bash
pnpm --filter @workspace/capy-deploy test   # 13 vitest + 5 python — pass
sudo CAPY_E2E_SKIP_LIVE=1 bash deploy/harness/ci-e2e.sh   # ALL PASSED
```

Log: `/tmp/capy-ci-e2e-protocol.log` (local run).

## GitHub Actions (prior to this push)

| Run | SHA | Result | Link |
|-----|-----|--------|------|
| E2E #7 | `e86ff51` | **failure** — `capy-e2e-staging cannot read API entry` after `extract_ok` | https://github.com/e3lCuK/capy/actions/runs/51143704155 |

Build smoke on that run: **passed** (reusable `capy-build.yml`).

## NOT RUN locally

- `ci-e2e-live.sh` (needs `DATABASE_URL` + systemd; intended in GHA job `deploy-e2e`).
- Live staging/production deploy workflows (no secrets / no trigger).

## Blockers to production-ready

Operator install, nginx/systemd migration, GHA E2E green on new commit, host sshd/sudoers sign-off.