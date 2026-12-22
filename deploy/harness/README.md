# Disposable deploy E2E harness

Strict server-path tests run **as root** on a disposable host or in GitHub Actions (`capy-deploy-e2e.yml`).

```bash
sudo bash deploy/harness/ci-e2e.sh      # assertions only (supervisor, ACLs, flock, rollback)
sudo bash deploy/harness/run-e2e.sh       # ci-e2e + notes on sshd fixture
```

- **Exit 0:** all assertions passed.
- **Exit 77** (`run-e2e.sh` only): not root or missing `python3`.
- Logs: `deploy/harness/last-ci-e2e.log`, `deploy/harness/last-e2e.log`.

`ci-e2e.sh` uses distinct UIDs, mock `systemctl`/`curl` on `PATH`, real `package-artifact.sh` + stdin extraction, `flock` on the deploy lock wrapper, malicious tar rejection, manual `CAPY_ROLLBACK_V1`, and activate rollback on restart failure.

Full SSH `ForceCommand` + exact `sudoers` on a host is still required for operator sign-off; the harness does not replace that review.