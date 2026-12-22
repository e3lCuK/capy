#!/usr/bin/env python3
"""Root staging deploy supervisor — reads bounded stdin only (no spool trust)."""

from __future__ import annotations

import os
import pwd
import grp
import subprocess
import sys
import tempfile
from pathlib import Path

from deploy_framing import FramingError, read_deploy_stream
from safe_extract import ExtractError, safe_extract

CAPY_LIB = Path("/usr/local/libexec/capy")
RELEASES_ROOT = Path("/var/lib/capy/releases/staging")
CURRENT_LINK = Path("/var/lib/capy/staging/current")
PREVIOUS_LINK = Path("/var/lib/capy/staging/previous")
WORK_ROOT = Path("/var/lib/capy-deploy/staging")
LOCK_FILE = WORK_ROOT / "deploy.lock"
EXTRACT_USER = "capy-extract-staging"
RUNTIME_GROUP = "capy-staging"
SYSTEMD_UNIT = "capy-staging-api"
HEALTH_PORT = 8082
MAX_RELEASE_DIRS = 6


def log(msg: str) -> None:
    print(f"capy-deploy: {msg}", file=sys.stderr, flush=True)


def validated_release_dir(git_sha: str) -> Path:
    base = RELEASES_ROOT.resolve()
    dest = (RELEASES_ROOT / git_sha).resolve()
    if not str(dest).startswith(str(base) + os.sep):
        raise FramingError("release path escape")
    return dest


def seal_release(release_dir: Path) -> None:
    api_dist = release_dir / "artifacts/api-server/dist"
    public = release_dir / "artifacts/bank-game/dist/public"
    if not api_dist.is_dir() or not (api_dist / "index.mjs").is_file():
        raise ExtractError("missing API entry")
    if not public.is_dir() or not (public / "index.html").is_file():
        raise ExtractError("missing web index")
    runtime_gid = grp.getgrnam(RUNTIME_GROUP).gr_gid
    os.chown(release_dir, 0, runtime_gid)
    os.chmod(release_dir, 0o750)
    for root, dirs, files in os.walk(release_dir):
        for d in dirs:
            p = Path(root) / d
            os.chown(p, 0, 0)
            os.chmod(p, 0o750)
        for f in files:
            p = Path(root) / f
            os.chown(p, 0, 0)
            if "artifacts/api-server/dist" in str(p):
                os.chmod(p, 0o640)
            elif "artifacts/bank-game/dist/public" in str(p):
                os.chmod(p, 0o644)
            else:
                os.chmod(p, 0o640)
    os.chmod(api_dist, 0o750)
    os.chmod(public, 0o755)
    marker = release_dir / ".capy-release-complete"
    marker.touch()
    os.chmod(marker, 0o444)


def activate(release_dir: Path) -> None:
    subprocess.run(
        [str(CAPY_LIB / "libexec/activate-staging.sh"), str(release_dir)],
        check=True,
        stdout=sys.stderr,
    )


def prune_releases() -> None:
    subprocess.run(
        [str(CAPY_LIB / "libexec/prune-releases-staging.sh")],
        check=True,
        stdout=sys.stderr,
    )


def main() -> int:
    if os.geteuid() != 0:
        log("must run as root")
        return 1
    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    os.chmod(WORK_ROOT, 0o700)
    try:
        header, payload = read_deploy_stream(sys.stdin.buffer, allowed_target="staging")
    except FramingError as exc:
        log(f"framing error: {exc}")
        return 1

    current_target = CURRENT_LINK.resolve() if CURRENT_LINK.is_symlink() else None
    release_dir = validated_release_dir(header.git_sha)
    if current_target == release_dir.resolve():
        log(f"idempotent active {header.git_sha}")
        return 0
    if (release_dir / ".capy-release-complete").exists():
        log("duplicate SHA rejected")
        return 1

    extract_pw = pwd.getpwnam(EXTRACT_USER)
    release_dir.mkdir(parents=True, exist_ok=True)
    os.chown(release_dir, extract_pw.pw_uid, extract_pw.pw_gid)
    os.chmod(release_dir, 0o750)

    with tempfile.NamedTemporaryFile(dir=WORK_ROOT, delete=False) as tmp:
        tmp.write(payload)
        archive_path = Path(tmp.name)
    os.chmod(archive_path, 0o600)

    try:
        os.chown(archive_path, 0, extract_pw.pw_gid)
        os.chmod(archive_path, 0o440)
        subprocess.run(
            [
                "runuser",
                "-u",
                EXTRACT_USER,
                "--",
                "/usr/bin/python3",
                str(CAPY_LIB / "lib/safe_extract.py"),
                "--archive",
                str(archive_path),
                "--dest",
                str(release_dir),
                "--expected-sha256",
                header.sha256,
                "--expected-git-sha",
                header.git_sha,
            ],
            check=True,
            stdout=sys.stderr,
            stderr=sys.stderr,
        )
        seal_release(release_dir)
        activate(release_dir)
        prune_releases()
    except (ExtractError, FramingError, subprocess.CalledProcessError) as exc:
        log(f"deploy failed: {exc}")
        if release_dir.exists() and not (release_dir / ".capy-release-complete").exists():
            subprocess.run(["rm", "-rf", str(release_dir)], check=False)
        return 1
    finally:
        archive_path.unlink(missing_ok=True)

    log(f"deploy_ok git_sha={header.git_sha}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())