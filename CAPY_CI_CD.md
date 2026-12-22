# Capy CI/CD (simplified auditable design)

## Model

1. SSH `capy-deploy-staging` — `/bin/bash`, **password locked**, `PermitUserRC no`, server-side `ForceCommand sudo -n …/supervisor-staging`.
2. **Root supervisor** (no args, stdin only) — strict framing, `flock` on `/var/lib/capy-deploy/staging/deploy.lock`, bounded stdin tar to `runuser -u capy-extract-staging -- safe_extract.py --archive -` (extract UID never reads root-private paths), seal ACLs, activate.
3. **No mutable spool trust** — no `job.json`; metadata never read from receiver-writable paths.
4. Releases under `/var/lib/capy/releases/staging/<40-hex-sha>/`; pointers `/var/lib/capy/staging/{current,previous}`.

Legacy `User capy-deploy` Match block is **preserved** in `90-capy-deploy-staging.conf`. Production SSH is unchanged until separate production install (not part of staging install).

## Secrets

| Environment | `CAPY_SSH_USER` |
|-------------|-----------------|
| staging | `capy-deploy-staging` |
| production | `capy-deploy-production` (after production cutover only) |

Pinned host key: `193.124.47.127 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOvkDgEhAkYVGcU5nDdEgD4yDvB3FVrpJ2yySO92KupU`

## Staging-only install (root)

```bash
set -euo pipefail
export CAPY_REPO=/path/to/capy-checkout
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
cp -a /etc/ssh/capy/authorized_keys "/root/authorized_keys.capy.bak.${STAMP}" 2>/dev/null || true
cp -a /etc/ssh/sshd_config.d/90-capy-deploy.conf "/root/90-capy-deploy.conf.bak.${STAMP}" 2>/dev/null || true

bash "$CAPY_REPO/deploy/server/install-staging.sh" "$CAPY_REPO"

# If auto-migration did not copy keys, install staging public key (no command= prefix; ForceCommand is server-side):
install -m 0640 -o root -g root /etc/ssh/capy/authorized_keys_staging

sshd -t && (systemctl reload ssh || systemctl reload sshd)
```

**Before first CI deploy:** migrate systemd `WorkingDirectory` **and** `ExecStart` and nginx `root` to `/var/lib/capy/staging/current/artifacts/...`. Bootstrap only creates `current` when absent. Step-by-step: [`deploy/OPERATOR_MIGRATION.md`](deploy/OPERATOR_MIGRATION.md).

**Rollback (approved SHA):** workflow `Capy rollback staging` / `Capy rollback production` — no arbitrary paths; no DB rollback.

**Rollback:** run `/root/capy-install-backup-<STAMP>/rollback.sh` (restores configs/libexec, does not delete backup).

## Production cutover

Separate doc/script (not enabled by staging install): create `capy-deploy-production`, `99-capy-deploy-production` sudoers, `90-capy-deploy-production.conf`, production keys only when operator-ready.

## Tests

```bash
pnpm --filter @workspace/capy-deploy test          # vitest + python framing
sudo bash deploy/harness/run-e2e.sh                # root-only E2E (or NOT RUN exit 77)
```

## CI

`capy-build.yml` uses `pnpm --filter @workspace/capy-deploy exec node ci/init-ci-postgres.mjs` (pg resolved via deploy package) before isolated API smoke.

**Not production-ready** until operator completes server install, nginx/systemd migration, and successful staging E2E on a disposable host.