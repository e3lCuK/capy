#!/usr/bin/env python3
"""Pointer resolution helpers — never treat active/previous releases as disposable."""

from __future__ import annotations

from pathlib import Path


def resolved_pointer(link: Path) -> Path | None:
    if not link.is_symlink():
        return None
    try:
        return link.resolve()
    except OSError:
        return None


def protected_release_dirs(
    releases_root: Path,
    current: Path,
    previous: Path,
) -> set[Path]:
    protected: set[Path] = set()
    for link in (current, previous):
        target = resolved_pointer(link)
        if target is not None and target.is_dir():
            protected.add(target.resolve())
    return protected


def may_remove_incomplete_release(
    release_dir: Path,
    *,
    releases_root: Path,
    current: Path,
    previous: Path,
) -> bool:
    release_dir = release_dir.resolve()
    root = releases_root.resolve()
    if release_dir.parent != root:
        return False
    if release_dir in protected_release_dirs(releases_root, current, previous):
        return False
    if (release_dir / ".capy-release-complete").exists():
        return False
    return True