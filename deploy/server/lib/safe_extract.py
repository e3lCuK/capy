#!/usr/bin/env python3
"""Bounded, strict tar extraction for Capy deploy archives."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import tarfile
from pathlib import Path

MAX_ARCHIVE_BYTES = 256 * 1024 * 1024
MAX_UNPACKED_BYTES = 512 * 1024 * 1024
MAX_ENTRIES = 50_000

ALLOWED_FILES = frozenset(
    {
        "capy-manifest.json",
    }
)
ALLOWED_PREFIXES = (
    "artifacts/api-server/dist/",
    "artifacts/bank-game/dist/public/",
)

GIT_SHA_RE = re.compile(r"^[a-f0-9]{40}$")


class ExtractError(Exception):
    pass


def normalize_name(name: str) -> str:
    if not name or name.startswith("/") or "\0" in name:
        raise ExtractError(f"invalid path: {name!r}")
    n = name.replace("\\", "/").lstrip("./")
    parts = n.split("/")
    if any(p in ("", "..") for p in parts):
        raise ExtractError(f"traversal in path: {name!r}")
    return n


def is_allowed_path(norm: str, *, is_dir: bool) -> bool:
    if norm in ALLOWED_FILES:
        return True
    for prefix in ALLOWED_PREFIXES:
        if norm.startswith(prefix):
            return True
        if is_dir and norm.rstrip("/") + "/" == prefix:
            return True
        if is_dir and prefix.startswith(norm.rstrip("/") + "/"):
            return True
    return False


def validate_manifest(data: bytes, expected_git_sha: str) -> None:
    try:
        doc = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ExtractError("manifest is not valid JSON") from exc
    if doc.get("protocol") != "CAPY_ARTIFACT_V1":
        raise ExtractError("manifest protocol mismatch")
    sha = doc.get("git_sha_full")
    if not isinstance(sha, str) or not GIT_SHA_RE.match(sha):
        raise ExtractError("manifest git_sha_full invalid")
    if sha != expected_git_sha.lower():
        raise ExtractError("manifest git_sha_full does not match deploy header")


def safe_extract(
    archive_path: Path,
    dest_dir: Path,
    *,
    expected_sha256: str,
    expected_git_sha: str,
) -> None:
    if str(archive_path) == "-":
        raise ExtractError("use safe_extract_bytes for stdin archives")
    if not archive_path.is_file():
        raise ExtractError("archive missing")
    size = archive_path.stat().st_size
    if size <= 0 or size > MAX_ARCHIVE_BYTES:
        raise ExtractError("archive size out of bounds")

    digest = hashlib.sha256()
    with archive_path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != expected_sha256.lower():
        raise ExtractError("archive sha256 mismatch")

    if dest_dir.exists():
        if not dest_dir.is_dir():
            raise ExtractError("dest is not a directory")
    else:
        dest_dir.mkdir(parents=True, exist_ok=False)
    dest_resolved = dest_dir.resolve()

    seen_dirs: set[str] = set()
    seen_files: set[str] = set()
    unpacked = 0
    manifest_data: bytes | None = None
    entry_count = 0

    with tarfile.open(archive_path, mode="r:") as stream:
        for member in stream:
            entry_count += 1
            if entry_count > MAX_ENTRIES:
                raise ExtractError("too many tar entries")

            if getattr(member, "issparse", lambda: False)() or member.isblk() or member.ischr() or member.isfifo():
                raise ExtractError(f"special member forbidden: {member.name}")

            if member.isdir():
                norm = normalize_name(member.name)
                if not is_allowed_path(norm, is_dir=True):
                    raise ExtractError(f"unexpected directory: {norm}")
                if norm in seen_dirs:
                    raise ExtractError(f"duplicate directory: {norm}")
                seen_dirs.add(norm)
                target = dest_resolved / norm
                if not str(target.resolve()).startswith(str(dest_resolved) + os.sep):
                    if target.resolve() != dest_resolved:
                        raise ExtractError("directory escape")
                target.mkdir(parents=True, exist_ok=True)
                continue

            if not member.isreg():
                raise ExtractError(f"unsupported member type: {member.name}")

            norm = normalize_name(member.name)
            if not is_allowed_path(norm, is_dir=False):
                raise ExtractError(f"unexpected file: {norm}")
            if norm in seen_files:
                raise ExtractError(f"duplicate file: {norm}")

            file_size = member.size
            if file_size < 0 or file_size > MAX_UNPACKED_BYTES:
                raise ExtractError("file size out of bounds")
            unpacked += file_size
            if unpacked > MAX_UNPACKED_BYTES:
                raise ExtractError("unpacked budget exceeded")

            target = dest_resolved / norm
            parent = target.parent
            parent.mkdir(parents=True, exist_ok=True)
            if not str(target.resolve()).startswith(str(dest_resolved) + os.sep):
                raise ExtractError("file path escape")

            extracted = stream.extractfile(member)
            if extracted is None:
                raise ExtractError(f"could not read file payload: {norm}")
            payload = extracted.read()
            if len(payload) != file_size:
                raise ExtractError(f"size mismatch for {norm}")

            with target.open("wb") as out:
                out.write(payload)
            os.chmod(target, 0o644)
            seen_files.add(norm)

            if norm == "capy-manifest.json":
                manifest_data = payload

    if manifest_data is None:
        raise ExtractError("capy-manifest.json missing from archive")
    validate_manifest(manifest_data, expected_git_sha)
    api_entry = dest_resolved / "artifacts/api-server/dist/index.mjs"
    web_index = dest_resolved / "artifacts/bank-game/dist/public/index.html"
    if not api_entry.is_file() or not web_index.is_file():
        raise ExtractError("required API/web entries missing after extract")


def safe_extract_bytes(
    payload: bytes,
    dest_dir: Path,
    *,
    expected_sha256: str,
    expected_git_sha: str,
) -> None:
    if hashlib.sha256(payload).hexdigest() != expected_sha256.lower():
        raise ExtractError("archive sha256 mismatch")
    import tempfile

    with tempfile.NamedTemporaryFile(delete=True) as tmp:
        tmp.write(payload)
        tmp.flush()
        safe_extract(
            Path(tmp.name),
            dest_dir,
            expected_sha256=expected_sha256,
            expected_git_sha=expected_git_sha,
        )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", required=True)
    parser.add_argument("--dest", required=True)
    parser.add_argument("--expected-sha256", required=True)
    parser.add_argument("--expected-git-sha", required=True)
    args = parser.parse_args()
    try:
        if args.archive == "-":
            data = sys.stdin.buffer.read()
            safe_extract_bytes(
                data,
                Path(args.dest),
                expected_sha256=args.expected_sha256,
                expected_git_sha=args.expected_git_sha,
            )
        else:
            safe_extract(
                Path(args.archive),
                Path(args.dest),
                expected_sha256=args.expected_sha256,
                expected_git_sha=args.expected_git_sha,
            )
    except ExtractError as exc:
        print(f"extract_error: {exc}", file=sys.stderr)
        return 1
    print("extract_ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())