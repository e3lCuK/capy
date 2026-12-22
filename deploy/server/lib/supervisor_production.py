#!/usr/bin/env python3
"""Root production deploy supervisor — bounded stdin only."""

from __future__ import annotations

import os
import pwd
import shutil
import subprocess
import sys
import time
from pathlib import Path

from deploy_framing import (
    FramingError,
    MAX_STREAM_SECONDS,
    read_deploy_body_after_protocol,
    read_exact_payload,
    read_first_line,
    read_rollback_request,
)
from release_acl import ReleaseAclError, apply_production_release_acls
from release_paths import may_remove_incomplete_release
from safe_extract import ExtractError

CAPY_LIB = Path("/usr/local/libexec/capy")
RELEASES_ROOT = Path("/var/lib/capy/releases/production")
CURRENT_LINK = Path("/var/lib/capy/production/current")
PREVIOUS_LINK = Path("/var/lib/capy/production/previous")
WORK_ROOT = Path("/var/lib/capy-deploy/production")
EXTRACT_USER = "capy-extract-production"


def log(msg: str) -> None:
    print(f"capy-deploy: {msg}", file=sys.stderr, flush=True)


def validated_release_dir(git_sha: str) -> Path:
    base = RELEASES_ROOT.resolve()
    if not all(c in "0123456789abcdef" for c in git_sha) or len(git_sha) != 40:
        raise FramingError("invalid git_sha for path")
    dest = (RELEASES_ROOT / git_sha).resolve()
    if dest.parent != base or dest.is_symlink():
        raise FramingError("release path invalid")
    return dest


def maybe_remove_incomplete(release_dir: Path) -> None:
    if may_remove_incomplete_release(
        release_dir,
        releases_root=RELEASES_ROOT,
        current=CURRENT_LINK,
        previous=PREVIOUS_LINK,
    ):
        shutil.rmtree(release_dir, ignore_errors=True)


def seal_release(release_dir: Path) -> None:
    apply_production_release_acls(release_dir)
    marker = release_dir / ".capy-release-complete"
    marker.touch(exist_ok=True)
    os.chmod(marker, 0o444)


def activate_release(release_dir: Path, git_sha: str) -> None:
    subprocess.run(
        [str(CAPY_LIB / "libexec/activate-production.sh"), str(release_dir), git_sha],
        check=True,
    )


def prune_best_effort() -> None:
    subprocess.run(
        [str(CAPY_LIB / "libexec/prune-releases-production.sh")],
        check=False,
    )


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
    activated = False
    try:
        subprocess.run(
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
        )
        seal_release(release_dir)
        activate_release(release_dir, header.git_sha)
        activated = True
        prune_best_effort()
    except (ExtractError, FramingError, ReleaseAclError, subprocess.CalledProcessError) as exc:
        log(f"deploy failed: {exc}")
        if not activated:
            maybe_remove_incomplete(release_dir)
        return 1
    log(f"deploy_ok git_sha={header.git_sha}")
    return 0


def rollback_to_sha(git_sha: str) -> int:
    release_dir = validated_release_dir(git_sha)
    if not (release_dir / ".capy-release-complete").is_file():
        return 1
    try:
        activate_release(release_dir, git_sha)
    except subprocess.CalledProcessError:
        return 1
    return 0


def main() -> int:
    if os.geteuid() != 0:
        return 1
    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    os.chmod(WORK_ROOT, 0o700)
    buf = sys.stdin.buffer
    stream_deadline = time.monotonic() + MAX_STREAM_SECONDS
    try:
        first = read_first_line(buf, stream_deadline)
        if first == "CAPY_ROLLBACK_V1":
            rb = read_rollback_request(
                buf,
                allowed_target="production",
                first_line=first,
                deadline=stream_deadline,
            )
            return rollback_to_sha(rb.git_sha)
        if first != "CAPY_DEPLOY_V1":
            raise FramingError("bad protocol")
        header = read_deploy_body_after_protocol(
            buf, allowed_target="production", deadline=stream_deadline
        )
        payload, digest = read_exact_payload(buf, header.size_bytes, stream_deadline)
        if digest != header.sha256:
            raise FramingError("sha256 mismatch")
        if time.monotonic() > stream_deadline:
            raise FramingError("stream timeout before EOF check")
        if buf.read(1):
            raise FramingError("trailing bytes")
        return deploy_payload(header, payload)
    except FramingError as exc:
        log(f"framing error: {exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())