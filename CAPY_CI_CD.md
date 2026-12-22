# Capy CI/CD (review bundle)

Infrastructure-only branch: GitHub Actions build and SSH deploy scripts for Ubuntu 24.04. **No server changes are applied by this document until reviewed.** Legacy Rostok workflow is disabled and cannot invoke `/opt/rostok/scripts/deploy.sh`.

## Toolchain (CI)

| Component | Version |
|-----------|---------|
| Runner | `ubuntu-latest` (linux x86_64) |
| Node.js | `22.23.1` (see `.node-version`, `package.json#engines`) |
| pnpm | `11.11.0` (`packageManager`, Corepack) |
| Lockfile | `pnpm install --frozen-lockfile` |
| Supply chain | `minimumReleaseAge: 1440` and `allowBuilds` in `pnpm-workspace.yaml` |

Full `git` history is required in CI (`fetch-depth: 0`) so Vite embeds commit count and short SHA via `artifacts/bank-game/vite.config.ts`.

## Workflows

| File | Trigger | Purpose |
|------|---------|---------|
| `.github/workflows/capy-build.yml` | `workflow_call` | Typecheck, tests, build, isolated API smoke, artifact upload |
| `.github/workflows/capy-deploy-staging.yml` | `push` → `staging` | Build + deploy job (`environment: staging`) |
| `.github/workflows/capy-deploy-production.yml` | `workflow_dispatch` on `main` only | Gate on full SHA ∈ `main`, `environment: production` approval |
| `.github/workflows/deploy.yml` | **disabled** (`if: false`) | Former Rostok deploy |

**Secrets (GitHub environments, not in builds):** `CAPY_SSH_HOST`, `CAPY_SSH_USER`, `CAPY_SSH_KEY`. Workflows use `permissions: contents: read` only; deploy workflows do not run on `pull_request`.

**SSH host key (pinned, no `ssh-keyscan`):** `193.124.47.127 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOvkDgEhAkYVGcU5nDdEgD4yDvB3FVrpJ2yySO92KupU`

**Concurrency:** `capy-deploy-staging` / `capy-deploy-production` with `cancel-in-progress: false`.

Production never promotes a staging artifact: it rebuilds the exact `git_sha` input on `main` and verifies `needs.build.outputs.git_sha_full == inputs.git_sha`.

## Build outputs

- `artifacts/api-server/dist/**` (bundled API + pino worker chunks)
- `artifacts/bank-game/dist/public/**`
- `capy-release.tar` + `capy-release.meta.json` (`deploy/ci/package-artifact.sh`)

### External runtime dependencies (API)

| Dependency | In archive? | Notes |
|------------|-------------|-------|
| Node.js 22.x | No | systemd `ExecStart` uses `/usr/bin/node` |
| PostgreSQL | No | `DATABASE_URL` from `/etc/capy/*.env` (not in CI artifacts) |
| nginx | No | Serves static `dist/public`; staging Basic Auth unchanged |

CI proves the bundled API starts in a temp dir **without** workspace `node_modules` when `DATABASE_URL` points at a disposable Postgres service (`deploy/ci/verify-api-isolated.sh`).

## SSH deploy identity and isolation

- Single Unix account `capy-deploy` with **two keys**, each `restrict,command=…` to a different root-owned entry under `/usr/local/libexec/capy/libexec/`.
- `staging-entry` sets `CAPY_DEPLOY_ROLE=staging` and only touches `/opt/capy/staging/**`, `capy-staging-api`, port **8082**.
- `production-entry` sets `CAPY_DEPLOY_ROLE=production` and only touches `/opt/capy/prod/**`, `capy-prod-api`, port **8081**.
- Header `target=` must match the entry role; cross-environment headers are rejected in `deploy/src/protocol.ts` and on-server `validate-header.mjs`.
- No shell, `eval`, or arbitrary remote command: CI streams a fixed `CAPY_DEPLOY_V1` header + tarball on stdin (`deploy/ci/deploy-via-ssh.sh`).
- Extraction runs as `capy-staging` / `capy` via `sudo -u` after tar listing validation (no symlinks/hardlinks/traversal).

**Shared-UID note:** If both keys map to the same `capy-deploy` user, isolation is entirely from **distinct forced commands** and hard-coded paths in each entry script. Prefer separate `command=` wrappers (already used) over a shared interactive shell. Application UIDs (`capy`, `capy-staging`) remain separate for runtime.

### Minimal migration (same keys)

1. Install libexec (below).
2. Replace `authorized_keys` `command=` targets from smoke echo scripts to `staging-entry` / `production-entry`.
3. Point GitHub environment secrets to the same host; keep `CAPY_SSH_USER=capy-deploy`.
4. Optional: set systemd `WorkingDirectory=/opt/capy/staging/current` (and prod) so atomic symlink switches take effect without touching `/opt/rostok` **:8080**.

## Server installation (single root block)

Run on the server as **root** after merging this branch (staging first). Substitute the checkout path.

```bash
export CAPY_REPO=/path/to/capy-checkout
bash "$CAPY_REPO/deploy/server/install.sh" "$CAPY_REPO"
install -m 0600 -o root -g root /etc/ssh/capy/authorized_keys   # from authorized_keys.example
systemctl reload ssh || systemctl reload sshd
```

**Rollback installation:** remove `/usr/local/libexec/capy`, delete `Include /etc/ssh/capy/sshd-capy-deploy.conf` from `sshd_config`, reload ssh, restore prior `authorized_keys`.

**Paths preserved:** `/opt/capy/prod`, `/opt/capy/staging`, `/etc/capy/prod.env`, `/etc/capy/staging.env`, existing nginx Basic Auth on staging, Rostok on **8080** untouched.

**Database:** deploy activates new code only; automatic DB rollback is **not** performed. Startup migrations in `artifacts/api-server/src/index.ts` run forward on boot—plan schema compatibility before production dispatch.

## Local / CI tests (deploy package)

```bash
pnpm install --frozen-lockfile
pnpm --filter @workspace/capy-deploy test
```

Covers malicious archive paths, wrong SHA/env, concurrent lock, failed-health rollback planning.

## Staging-only validation (operator, no agent SSH)

1. Merge this branch to `staging` after review.
2. Configure GitHub **staging** environment secrets (`CAPY_SSH_*`).
3. Install server libexec on the host; wire staging `authorized_keys` to `staging-entry`.
4. Push to `staging` or re-run `Capy deploy staging` workflow.
5. Confirm `curl -fsS http://127.0.0.1:8082/api` → `{"status":"ok"}` and nginx staging site still serves `dist/public`.
6. Do **not** run production `workflow_dispatch` until production keys and approvers are configured.

**This agent did not run server-side tests.**

See `deploy/REPORT.md` for the latest automation run summary on this branch.