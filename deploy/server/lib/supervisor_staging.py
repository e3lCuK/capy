#!/usr/bin/env python3
"""Root staging deploy supervisor — bounded stdin only."""

from __future__ import annotations

import os
import pwd
import subprocess
import sys
from pathlib import Path

import time

from deploy_framing import (
    FramingError,
    read_deploy_body_after_protocol,
    read_rollback_request,
)
from release_acl import apply_staging_release_acls
from safe_extract import ExtractError

CAPY_LIB = Path("/usr/local/libexec/capy")
RELEASES_ROOT = Path("/var/lib/capy/releases/staging")
CURRENT_LINK = Path("/var/lib/capy/staging/current")
WORK_ROOT = Path("/var/lib/capy-deploy/staging")
EXTRACT_USER = "capy-extract-staging"


def log(msg: str) -> None:
    print(f"capy-deploy: {msg}", file=sys.stderr, flush=True)


def validated_release_dir(git_sha: str) -> Path:
    base = RELEASES_ROOT.resolve()
    if not all(c in "0123456789abcdef" for c in git_sha) or len(git_sha) != 40:
        raise FramingError("invalid git_sha for path")
    dest = (RELEASES_ROOT / git_sha).resolve()
    if dest.parent != base:
        raise FramingError("release path escape")
    if dest.is_symlink():
        raise FramingError("release path is symlink")
    return dest


def seal_release(release_dir: Path) -> None:
    apply_staging_release_acls(release_dir)
    marker = release_dir / ".capy-release-complete"
    marker.touch(exist_ok=True)
    os.chmod(marker, 0o444)


def activate_release(release_dir: Path, git_sha: str) -> None:
    proc = subprocess.run(
        [
            str(CAPY_LIB / "libexec/activate-staging.sh"),
            str(release_dir),
            git_sha,
        ],
        capture_output=True,
        text=True,
    )
    if proc.stdout:
        print(proc.stdout, file=sys.stderr, end="")
    if proc.stderr:
        print(proc.stderr, file=sys.stderr, end="")
    if proc.returncode != 0:
        raise subprocess.CalledProcessError(proc.returncode, proc.args, proc.stdout, proc.stderr)


def prune() -> None:
    subprocess.run([str(CAPY_LIB / "libexec/prune-releases-staging.sh")], check=True)


def deploy_payload(header, payload: bytes) -> int:
    release_dir = validated_release_dir(header.git_sha)
    current = CURRENT_LINK.resolve() if CURRENT_LINK.is_symlink() else None
    if current == release_dir.resolve():
        log(f"idempotent active {header.git_sha}")
        return 0
    if (release_dir / ".capy-release-complete").exists():
        log("duplicate SHA rejected")
        return 1

    extract_pw = pwd.getpwnam(EXTRACT_USER)
    if release_dir.exists():
        raise FramingError("release path exists")
    release_dir.mkdir(parents=True, exist_ok=False)
    os.chown(release_dir, extract_pw.pw_uid, extract_pw.pw_gid)
    os.chmod(release_dir, 0o750)

    try:
        proc = subprocess.run(
            [
                "runuser",
                "-u",
                EXTRACT_USER,
                "--",
                "/usr/bin/python3",
                str(CAPY_LIB / "lib/safe_extract.py"),
                "--archive",
                "-",
                "--dest",
                str(release_dir),
                "--expected-sha256",
                header.sha256,
                "--expected-git-sha",
                header.git_sha,
            ],
            input=payload,
            check=True,
            capture_output=True,
        )
        if proc.stdout:
            sys.stderr.buffer.write(proc.stdout)
        seal_release(release_dir)
        activate_release(release_dir, header.git_sha)
        prune()
    except subprocess.CalledProcessError as exc:
        if exc.stderr:
            sys.stderr.buffer.write(exc.stderr)
        log(f"deploy failed: {exc}")
        subprocess.run(["rm", "-rf", str(release_dir)], check=False)
        return 1
    except (ExtractError, FramingError) as exc:
        log(f"deploy failed: {exc}")
        subprocess.run(["rm", "-rf", str(release_dir)], check=False)
        return 1
    log(f"deploy_ok git_sha={header.git_sha}")
    return 0


def rollback_to_sha(git_sha: str) -> int:
    release_dir = validated_release_dir(git_sha)
    if not (release_dir / ".capy-release-complete").is_file():
        log("rollback target not a complete release")
        return 1
    activate_release(release_dir, git_sha)
    log(f"rollback_ok git_sha={git_sha}")
    return 0


def main() -> int:
    if os.geteuid() != 0:
        log("must run as root")
        return 1
    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    os.chmod(WORK_ROOT, 0o700)
    buf = sys.stdin.buffer
    try:
        first = buf.readline()
        if not first:
            raise FramingError("empty stream")
        line = first.decode("ascii", errors="strict").strip()
        if line == "CAPY_ROLLBACK_V1":
            rb = read_rollback_request(buf, allowed_target="staging", first_line=line)
            return rollback_to_sha(rb.git_sha)
        if line != "CAPY_DEPLOY_V1":
            raise FramingError("bad protocol")
        header = read_deploy_body_after_protocol(buf, allowed_target="staging")
        payload_deadline = time.monotonic() + 630
        from deploy_framing import read_exact_payload

        payload, digest = read_exact_payload(buf, header.size_bytes, payload_deadline)
        if digest != header.sha256:
            raise FramingError("sha256 mismatch")
        extra = buf.read(1)
        if extra:
            raise FramingError("trailing bytes after payload")
        return deploy_payload(header, payload)
    except FramingError as exc:
        log(f"framing error: {exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())