# Capy CI/CD

Review-only automation for Ubuntu 24.04. Legacy Rostok [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) is hard-disabled.

## GitHub secrets (per environment)

| Secret | Staging | Production |
|--------|---------|------------|
| `CAPY_SSH_HOST` | same host | same host |
| `CAPY_SSH_KEY` | **existing staging public key** (unchanged) | **existing production public key** |
| `CAPY_SSH_USER` | **`capy-deploy-staging`** | **`capy-deploy-production`** |

Pinned host key (no `ssh-keyscan`): `193.124.47.127 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOvkDgEhAkYVGcU5nDdEgD4yDvB3FVrpJ2yySO92KupU`

Production deploy: **manual** `workflow_dispatch` on `main` with full 40-char SHA on `main` only. No auto prod on push. Rebuilds that SHA (never promotes staging artifacts).

## Architecture (post-review)

- **SSH receivers** `capy-deploy-staging` / `capy-deploy-production` — locked accounts, separate `AuthorizedKeysFile`, forced command only, stdin `CAPY_DEPLOY_V1` + tarball.
- **Single sudoers line each** — `NOPASSWD: /usr/local/libexec/capy/libexec/supervisor-staging` (resp. `supervisor-production`), `!setenv`, no arguments.
- **Root supervisor** — validates spool, runs **Python** [`safe_extract.py`](deploy/server/lib/safe_extract.py) as `capy-extract-*`, seals release read-only under **`/var/lib/capy/releases/{staging,production}/<sha>`** (not under runtime-owned `/opt/capy`).
- **Pointers** — root-owned `/var/lib/capy/staging/current` (+ `previous`); switch **`current` before** `systemctl restart`; rollback pointer + restart + health on failure.
- **Runtime** — `capy-staging` / `capy` keep **`/opt/capy/...`** for mutable state only; systemd/nginx should read code via `/var/lib/capy/.../current/artifacts/...` after cutover.

## Staging-only installation (root block)

**Preflight on server:** Ubuntu 24.04, `sshd -t` passes, backups taken, production smoke keys left until separate cutover.

```bash
set -euo pipefail
export CAPY_REPO=/path/to/capy-checkout   # this branch
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
cp -a /etc/ssh/capy/authorized_keys "/root/authorized_keys.capy.bak.${STAMP}" 2>/dev/null || true
cp -a /etc/ssh/sshd_config.d/90-capy-deploy.conf "/root/90-capy-deploy.conf.bak.${STAMP}" 2>/dev/null || true

bash "$CAPY_REPO/deploy/server/install-staging.sh" "$CAPY_REPO"

# Move staging deploy key to separate file (reuse same public key material):
# restrict,command="/usr/local/libexec/capy/libexec/ssh-receiver-staging.sh" ssh-ed25519 AAAA... comment
install -m 0640 -o root -g root /etc/ssh/capy/authorized_keys_staging

# Keep existing production/smoke lines in /etc/ssh/capy/authorized_keys until production cutover.
sshd -t && (systemctl reload ssh || systemctl reload sshd)
```

**Rollback:** restore backups under `/root/*bak*`, remove `/usr/local/libexec/capy`, `/etc/ssh/sshd_config.d/90-capy-deploy.conf`, `/etc/sudoers.d/99-capy-deploy`, reload ssh.

### systemd + nginx staging cutover (after first successful deploy)

Point both **`WorkingDirectory`** and **`ExecStart`** at the immutable tree, e.g.:

- `WorkingDirectory=/var/lib/capy/staging/current`
- `ExecStart=/usr/bin/node /var/lib/capy/staging/current/artifacts/api-server/dist/index.mjs`
- nginx `root /var/lib/capy/staging/current/artifacts/bank-game/dist/public;`

Staging unit hardening example:

- `ProtectSystem=strict`
- `ProtectHome=true`
- `ReadWritePaths=/opt/capy/staging` (mutable data only; code lives under `/var/lib/capy`)

## Production activation (separate, not run by staging install)

1. Schedule maintenance; confirm staging deploy healthy on **8082**.
2. Populate `/etc/ssh/capy/authorized_keys_production` with production key → `ssh-receiver-production.sh`.
3. Copy/link production libexec paths only if diverged; run `supervisor-production` sudoers already installed but unused.
4. Bootstrap `/var/lib/capy/production/current` from known-good prod dist if needed (mirror staging bootstrap).
5. Update **prod** systemd/nginx to `/var/lib/capy/production/current/...`.
6. Set GitHub **production** `CAPY_SSH_USER=capy-deploy-production`; manual dispatch only.

## Migration from monolithic `capy-deploy`

| Before | After |
|--------|--------|
| `User capy-deploy` + `/etc/ssh/capy/authorized_keys` | `capy-deploy-staging` + `authorized_keys_staging`, `capy-deploy-production` + `authorized_keys_production` |
| `/etc/ssh/sshd_config.d/90-capy-deploy.conf` Match | **Replace file** with repo template (do not append second Match) |
| Smoke `command=` echo entries | Keep until new receiver tested; then swap staging key `command=` only |

## CI toolchain

Node `22.23.1`, pnpm `11.11.0`, frozen lockfile, `fetch-depth: 0`, `allowBuilds` + `minimumReleaseAge`.

## Tests (local)

```bash
pnpm install --frozen-lockfile
pnpm --filter @workspace/capy-deploy test
```

Integration suite runs `package-artifact.sh`, `safe_extract.py`, and activation rollback harness (mock `systemctl`/`curl`).

## Prior test fix (unchanged intent)

`player-level.test.ts` references `debug-reset.ts` instead of removed `debug.ts` so route audits match the repo layout — not game logic.

## Operator validation (staging)

1. Set staging secrets (`CAPY_SSH_USER=capy-deploy-staging`).
2. Install block above.
3. Push `staging` → workflow builds push SHA, verifies match, deploys via SSH stream.

**Agents do not run live server SSH tests.**