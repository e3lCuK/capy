# Operator migration (existing `/opt/capy/*` → immutable releases)

Preserve live traffic on `/opt/capy/staging` (port **8082**) and `/opt/capy/prod` (port **8081**) until you cut over. No automatic database rollback.

## 1. Staging install (does not enable production SSH/sudoers)

On the staging host as root:

```bash
git clone <repo> /root/capy-src && cd /root/capy-src
git checkout <approved-branch-or-tag>
bash deploy/server/install-staging.sh /root/capy-src
```

- Populate `/etc/ssh/capy/authorized_keys_staging` with the **staging** CI public key only.
- Set GitHub **staging** secrets: `CAPY_SSH_HOST`, `CAPY_SSH_USER=capy-deploy-staging`, `CAPY_SSH_KEY`.

Bootstrap creates `/var/lib/capy/staging/current` from existing `/opt/capy/staging/artifacts/...` when no pointer exists yet.

## 2. systemd (staging example)

Point runtime at the immutable release symlink (mutable app data stays under `/opt/capy/staging` if needed):

```ini
[Service]
User=capy-staging
WorkingDirectory=/var/lib/capy/staging/current/artifacts/api-server/dist
ExecStart=/usr/bin/node /var/lib/capy/staging/current/artifacts/api-server/dist/index.mjs
# Environment files, ports, etc. unchanged — listen on 8082
```

Reload after editing: `systemctl daemon-reload && systemctl restart capy-staging-api`.

## 3. nginx (staging example)

```nginx
root /var/lib/capy/staging/current/artifacts/bank-game/dist/public;
# proxy /api → 127.0.0.1:8082
```

Run `nginx -t && systemctl reload nginx`.

## 4. First CI deploy

After systemd/nginx reference `current`, push to `staging` or run **Capy deploy staging**. Verify:

- `/var/lib/capy/staging/current` → `/var/lib/capy/releases/staging/<40-hex-sha>/`
- `curl -fsS http://127.0.0.1:8082/api` returns `"status":"ok"`.

## 5. Production cutover (separate)

```bash
bash deploy/server/install-production.sh /root/capy-src
```

Use `capy-deploy-production`, `/etc/ssh/capy/authorized_keys_production`, and **production** environment secrets (independent key). Deploy only via **Capy deploy production** on `main` with an exact SHA on `main`.

## Rollback (manual, approved SHA only)

GitHub Actions → **Capy rollback staging** (or **production**) → enter full **40-char hex** of a **complete** release already on disk (`ls /var/lib/capy/releases/staging`).

No arbitrary paths or shell commands. Does not roll back PostgreSQL.

Install backups: `/root/capy-install-backup-*` and `/root/capy-production-install-backup-*`; run bundled `rollback.sh` to restore prior libexec/sshd/sudoers files only.