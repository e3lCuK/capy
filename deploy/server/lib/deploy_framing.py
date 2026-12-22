#!/usr/bin/env python3
"""Strict CAPY_DEPLOY_V1 stdin framing (header before any filesystem use)."""

from __future__ import annotations

import hashlib
import re
import select
import sys
import time
from dataclasses import dataclass
from typing import BinaryIO

PROTOCOL = "CAPY_DEPLOY_V1"
MAX_ARCHIVE_BYTES = 256 * 1024 * 1024
MAX_HEADER_SECONDS = 30
MAX_STREAM_SECONDS = 630
HEADER_LINES = 5

GIT_SHA_RE = re.compile(r"^[a-f0-9]{40}$")
SHA256_RE = re.compile(r"^[a-f0-9]{64}$")
SIZE_RE = re.compile(r"^[0-9]+$")


class FramingError(Exception):
    pass


@dataclass(frozen=True)
class DeployHeader:
    target: str
    git_sha: str
    sha256: str
    size_bytes: int


@dataclass(frozen=True)
class RollbackRequest:
    target: str
    git_sha: str


ROLLBACK_PROTOCOL = "CAPY_ROLLBACK_V1"


def _can_select(buffer: BinaryIO) -> bool:
    try:
        fd = buffer.fileno()
        return fd >= 0
    except (OSError, ValueError, AttributeError):
        return False


def _read_line_timed(buffer: BinaryIO, deadline: float) -> bytes:
    if not _can_select(buffer):
        if time.monotonic() > deadline:
            raise FramingError("header read timeout")
        line = buffer.readline()
        if not line:
            raise FramingError("unexpected EOF during header")
        return line.rstrip(b"\r\n")

    line = bytearray()
    while True:
        now = time.monotonic()
        if now > deadline:
            raise FramingError("header read timeout")
        wait = max(0.0, deadline - now)
        ready, _, _ = select.select([buffer], [], [], min(wait, 1.0))
        if not ready:
            continue
        ch = buffer.read(1)
        if not ch:
            raise FramingError("unexpected EOF during header")
        if ch == b"\n":
            break
        if ch == b"\r":
            continue
        line.extend(ch)
        if len(line) > 512:
            raise FramingError("header line too long")
    return bytes(line)


def _parse_deploy_lines(
    lines: list[str], *, allowed_target: str, protocol: str
) -> DeployHeader:
    if len(lines) != 5:
        raise FramingError("bad header line count")
    protocol_line, target_line, git_line, sha_line, size_line = lines
    if protocol_line != protocol:
        raise FramingError("bad protocol")
    if not target_line.startswith("target="):
        raise FramingError("bad target line")
    target = target_line.split("=", 1)[1]
    if target != allowed_target:
        raise FramingError("target role mismatch")
    if not git_line.startswith("git_sha="):
        raise FramingError("bad git_sha line")
    git_sha = git_line.split("=", 1)[1].lower()
    if not GIT_SHA_RE.match(git_sha):
        raise FramingError("invalid git_sha")
    if not sha_line.startswith("sha256="):
        raise FramingError("bad sha256 line")
    sha256 = sha_line.split("=", 1)[1].lower()
    if not SHA256_RE.match(sha256):
        raise FramingError("invalid sha256")
    if not size_line.startswith("size="):
        raise FramingError("bad size line")
    size_raw = size_line.split("=", 1)[1]
    if not SIZE_RE.match(size_raw):
        raise FramingError("invalid size decimal")
    size_bytes = int(size_raw, 10)
    if size_bytes <= 0 or size_bytes > MAX_ARCHIVE_BYTES:
        raise FramingError("size out of bounds")
    return DeployHeader(target=target, git_sha=git_sha, sha256=sha256, size_bytes=size_bytes)


def read_first_line(buffer: BinaryIO, deadline: float) -> str:
    raw = _read_line_timed(buffer, deadline)
    return raw.decode("ascii", errors="strict").strip()


def read_deploy_header(
    buffer: BinaryIO, *, allowed_target: str, deadline: float | None = None
) -> DeployHeader:
    deadline = deadline if deadline is not None else time.monotonic() + MAX_HEADER_SECONDS
    lines: list[str] = []
    while len(lines) < HEADER_LINES:
        raw = _read_line_timed(buffer, deadline)
        lines.append(raw.decode("ascii", errors="strict").strip())
    blank = _read_line_timed(buffer, deadline)
    if blank.strip():
        raise FramingError("expected blank line after header")
    return _parse_deploy_lines(lines, allowed_target=allowed_target, protocol=PROTOCOL)


def read_deploy_body_after_protocol(
    buffer: BinaryIO, *, allowed_target: str, deadline: float
) -> DeployHeader:
    lines = [PROTOCOL]
    while len(lines) < HEADER_LINES:
        raw = _read_line_timed(buffer, deadline)
        lines.append(raw.decode("ascii", errors="strict").strip())
    blank = _read_line_timed(buffer, deadline)
    if blank.strip():
        raise FramingError("expected blank line after header")
    return _parse_deploy_lines(lines, allowed_target=allowed_target, protocol=PROTOCOL)


def read_rollback_request(
    buffer: BinaryIO, *, allowed_target: str, first_line: str, deadline: float
) -> RollbackRequest:
    if first_line != ROLLBACK_PROTOCOL:
        raise FramingError("bad rollback protocol")
    target_line = _read_line_timed(buffer, deadline).decode("ascii", errors="strict").strip()
    git_line = _read_line_timed(buffer, deadline).decode("ascii", errors="strict").strip()
    blank = _read_line_timed(buffer, deadline)
    if blank.strip():
        raise FramingError("expected blank line after rollback header")
    if not target_line.startswith("target="):
        raise FramingError("bad target line")
    target = target_line.split("=", 1)[1]
    if target != allowed_target:
        raise FramingError("target role mismatch")
    if not git_line.startswith("git_sha="):
        raise FramingError("bad git_sha line")
    git_sha = git_line.split("=", 1)[1].lower()
    if not GIT_SHA_RE.match(git_sha):
        raise FramingError("invalid git_sha")
    assert_clean_eof(buffer, deadline)
    return RollbackRequest(target=target, git_sha=git_sha)


def assert_clean_eof(buffer: BinaryIO, deadline: float) -> None:
    """Ensure no trailing byte before stream end; do not block past deadline."""
    if time.monotonic() > deadline:
        raise FramingError("stream timeout before EOF check")
    if _can_select(buffer):
        wait = max(0.0, deadline - time.monotonic())
        ready, _, _ = select.select([buffer], [], [], wait)
        if not ready:
            return
        chunk = buffer.read(1)
        if not chunk:
            return
        raise FramingError("trailing bytes after stream")
    chunk = buffer.read(1)
    if chunk:
        raise FramingError("trailing bytes after stream")


def read_exact_payload(buffer: BinaryIO, size_bytes: int, deadline: float) -> tuple[bytes, str]:
    chunks: list[bytes] = []
    remaining = size_bytes
    digest = hashlib.sha256()
    while remaining > 0:
        if time.monotonic() > deadline:
            raise FramingError("payload read timeout")
        if _can_select(buffer):
            wait = max(0.0, deadline - time.monotonic())
            ready, _, _ = select.select([buffer], [], [], min(wait, 1.0))
            if not ready:
                continue
        chunk = buffer.read(min(1024 * 1024, remaining))
        if not chunk:
            raise FramingError("short read on payload")
        chunks.append(chunk)
        digest.update(chunk)
        remaining -= len(chunk)
    return b"".join(chunks), digest.hexdigest()


def read_deploy_stream(buffer: BinaryIO, *, allowed_target: str) -> tuple[DeployHeader, bytes]:
    deadline = time.monotonic() + MAX_STREAM_SECONDS
    header = read_deploy_header(buffer, allowed_target=allowed_target, deadline=deadline)
    payload, digest = read_exact_payload(buffer, header.size_bytes, deadline)
    if digest != header.sha256:
        raise FramingError("sha256 mismatch")
    assert_clean_eof(buffer, deadline)
    return header, payload