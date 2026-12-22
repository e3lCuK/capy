# Disposable deploy E2E harness

Mandatory identity/SSH/sudoers tests run **only as root** on a disposable host or fixture VM.

```bash
sudo bash deploy/harness/run-e2e.sh
```

Exit code **77** means **NOT RUN** (insufficient privileges or tools). Logs: `deploy/harness/last-e2e.log`.

This does **not** prove production readiness without operator review of real `sshd`/`sudoers` on the target server.