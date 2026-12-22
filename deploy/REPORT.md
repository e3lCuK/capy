# Capy CI/CD report

## Commit

See branch tip after push (prior doc: `4623579`).

## Fix summary

- **E2E ACL:** production-shaped `e2e-layout.sh`; `release_acl.py` reads `CAPY_LIB_ROOT`, `CAPY_E2E_PREFIX`, and runtime user/group from env (harness sets `capy-e2e-*`; servers use defaults). Harness prefix defaults to `$RUNNER_TEMP` (not `noacl` `/tmp` on some GHA runners) with fail-closed ACL probe before deploy.
- **GHA sudo:** `sudo env DATABASE_URL=… RUNNER_TEMP=…` (Ubuntu sudo ignores `-E`).
- **EOF framing:** `assert_clean_eof()` uses `select` + deadline instead of blocking `buf.read(1)`.
- **Live E2E:** real `curl`/`systemctl`; separate production tree (`$PREFIX-prod/var-lib-capy`) and identities.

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