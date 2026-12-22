#!/usr/bin/env python3
"""Least-privilege ACLs/permissions for sealed staging/production releases."""

from __future__ import annotations

import grp
import os
import shutil
import subprocess
import sys
from pathlib import Path

_SETFACL = shutil.which("setfacl") or "/usr/bin/setfacl"


class ReleaseAclError(RuntimeError):
    pass


def _capy_lib_root() -> Path:
    return Path(os.environ.get("CAPY_LIB_ROOT", "/var/lib/capy"))


def _staging_runtime_user() -> str:
    return os.environ.get("CAPY_STAGING_RUNTIME_USER", "capy-staging")


def _staging_runtime_group() -> str:
    return os.environ.get("CAPY_STAGING_RUNTIME_GROUP", _staging_runtime_user())


def _production_runtime_user() -> str:
    return os.environ.get("CAPY_PRODUCTION_RUNTIME_USER", "capy")


def _production_runtime_group() -> str:
    return os.environ.get("CAPY_PRODUCTION_RUNTIME_GROUP", _production_runtime_user())


def _staging_parent_paths() -> list[Path]:
    root = _capy_lib_root()
    parents = [
        root,
        root / "staging",
        root / "releases",
        root / "releases" / "staging",
    ]
    extra = os.environ.get("CAPY_E2E_PREFIX", "").strip()
    if extra:
        parents.insert(0, Path(extra))
    return parents


def _production_parent_paths() -> list[Path]:
    root = _capy_lib_root()
    parents = [
        root,
        root / "production",
        root / "releases",
        root / "releases" / "production",
    ]
    extra = os.environ.get("CAPY_E2E_PREFIX", "").strip()
    if extra:
        parents.insert(0, Path(extra))
    return parents


def _acl_diag(path: Path) -> str:
    proc = subprocess.run(
        [shutil.which("getfacl") or "/usr/bin/getfacl", "-p", str(path)],
        capture_output=True,
        text=True,
    )
    body = (proc.stdout or proc.stderr).strip()
    return body or f"(getfacl exit {proc.returncode})"


def _setfacl(args: list[str]) -> None:
    if not os.path.isfile(_SETFACL):
        raise ReleaseAclError("setfacl not installed (install acl package)")
    proc = subprocess.run([_SETFACL, *args], capture_output=True, text=True)
    if proc.returncode != 0:
        raise ReleaseAclError(
            f"setfacl failed ({proc.returncode}): {' '.join(args)!r} — {proc.stderr.strip()}"
        )


def _traverse_acl_chain(release_dir: Path, leaf: Path, username: str) -> None:
    base = release_dir.resolve()
    cur = leaf.resolve()
    while cur != base and str(cur).startswith(str(base)):
        _setfacl(["-m", f"u:{username}:--x", str(cur)])
        cur = cur.parent


def _runuser_can(username: str, op: str, path: Path) -> bool:
    proc = subprocess.run(
        ["runuser", "-u", username, "--", "test", op, str(path)],
        capture_output=True,
    )
    return proc.returncode == 0


def verify_staging_release_access(release_dir: Path) -> None:
    release_dir = release_dir.resolve()
    api_entry = release_dir / "artifacts/api-server/dist/index.mjs"
    web_index = release_dir / "artifacts/bank-game/dist/public/index.html"
    if not api_entry.is_file() or not web_index.is_file():
        raise ReleaseAclError("release tree incomplete for access verify")

    runtime = _staging_runtime_user()
    if not _runuser_can(runtime, "-r", api_entry):
        raise ReleaseAclError(
            f"{runtime} cannot read API entry\n{_acl_diag(api_entry)}"
        )
    if not _runuser_can("www-data", "-r", web_index):
        raise ReleaseAclError("www-data cannot read web root index")
    if _runuser_can("www-data", "-r", api_entry):
        raise ReleaseAclError("www-data must not read API entry")


def verify_production_release_access(release_dir: Path) -> None:
    release_dir = release_dir.resolve()
    api_entry = release_dir / "artifacts/api-server/dist/index.mjs"
    web_index = release_dir / "artifacts/bank-game/dist/public/index.html"
    runtime = _production_runtime_user()
    if not api_entry.is_file() or not web_index.is_file():
        raise ReleaseAclError("release tree incomplete for access verify")
    if not _runuser_can(runtime, "-r", api_entry):
        raise ReleaseAclError(
            f"{runtime} cannot read API entry\n{_acl_diag(api_entry)}"
        )
    if not _runuser_can("www-data", "-r", web_index):
        raise ReleaseAclError("www-data cannot read web root index")
    if _runuser_can("www-data", "-r", api_entry):
        raise ReleaseAclError("www-data must not read API entry")


def _e2e_posix_acls() -> bool:
    return os.environ.get("CAPY_E2E_POSIX_ACLS", "").strip() == "1"


def _api_tree_path(path: Path, api_dist: Path) -> bool:
    path = path.resolve()
    api_dist = api_dist.resolve()
    return (
        path == api_dist
        or str(path).startswith(f"{api_dist}/")
        or str(api_dist).startswith(f"{path}/")
    )


def _public_tree_path(path: Path, public: Path) -> bool:
    path = path.resolve()
    public = public.resolve()
    return (
        path == public
        or str(path).startswith(f"{public}/")
        or str(public).startswith(f"{path}/")
    )


def _apply_release_posix(release_dir: Path, runtime_grp: str) -> None:
    gid = grp.getgrnam(runtime_grp).gr_gid
    release_dir = release_dir.resolve()
    api_dist = release_dir / "artifacts/api-server/dist"
    public = release_dir / "artifacts/bank-game/dist/public"

    os.chown(release_dir, 0, 0)
    os.chmod(release_dir, 0o755)

    for root, dirs, files in os.walk(release_dir):
        root_p = Path(root)
        for d in dirs:
            p = root_p / d
            if _public_tree_path(p, public):
                os.chown(p, 0, 0)
                os.chmod(p, 0o755)
            elif _api_tree_path(p, api_dist):
                os.chown(p, 0, gid)
                os.chmod(p, 0o750)
            else:
                os.chown(p, 0, 0)
                os.chmod(p, 0o755)
        for f in files:
            p = root_p / f
            if _public_tree_path(p, public):
                os.chown(p, 0, 0)
                os.chmod(p, 0o644)
            elif _api_tree_path(p, api_dist):
                os.chown(p, 0, gid)
                os.chmod(p, 0o640)
            else:
                os.chown(p, 0, 0)
                os.chmod(p, 0o640)

    os.chown(api_dist, 0, gid)
    os.chmod(api_dist, 0o750)
    os.chown(public, 0, 0)
    os.chmod(public, 0o755)


def _apply_staging_release_posix(release_dir: Path) -> None:
    _apply_release_posix(release_dir, _staging_runtime_group())


def _apply_production_release_posix(release_dir: Path) -> None:
    _apply_release_posix(release_dir, _production_runtime_group())


def apply_staging_release_acls(release_dir: Path) -> None:
    if _e2e_posix_acls():
        _apply_staging_release_posix(release_dir)
        verify_staging_release_access(release_dir)
        return

    runtime = _staging_runtime_user()
    runtime_grp = grp.getgrnam(_staging_runtime_group()).gr_name
    release_dir = release_dir.resolve()
    api_dist = release_dir / "artifacts/api-server/dist"
    public = release_dir / "artifacts/bank-game/dist/public"

    os.chown(release_dir, 0, 0)
    os.chmod(release_dir, 0o755)

    for parent in _staging_parent_paths():
        if parent.is_dir():
            _setfacl(["-m", f"u:{runtime}:--x", str(parent)])
            _setfacl(["-m", "u:www-data:--x", str(parent)])

    for root, dirs, files in os.walk(release_dir):
        root_p = Path(root)
        for d in dirs:
            p = root_p / d
            if str(p).startswith(str(public)):
                os.chmod(p, 0o755)
            elif str(p).startswith(str(api_dist)):
                os.chmod(p, 0o750)
            else:
                os.chmod(p, 0o750)
            os.chown(p, 0, 0)
        for f in files:
            p = root_p / f
            if str(p).startswith(str(public)):
                os.chmod(p, 0o644)
            else:
                os.chmod(p, 0o640)
            os.chown(p, 0, 0)

    os.chmod(api_dist, 0o750)
    _traverse_acl_chain(release_dir, api_dist, runtime)
    _setfacl(["-R", "-m", f"g:{runtime_grp}:rx", str(api_dist)])
    _setfacl(["-R", "-m", f"u:{runtime}:rx", str(api_dist)])
    _setfacl(["-R", "-m", "u:www-data:---", str(api_dist)])

    os.chmod(public, 0o755)
    _traverse_acl_chain(release_dir, public, "www-data")
    _setfacl(["-R", "-m", "u:www-data:rX", str(public)])

    verify_staging_release_access(release_dir)


def apply_production_release_acls(release_dir: Path) -> None:
    if _e2e_posix_acls():
        _apply_production_release_posix(release_dir)
        verify_production_release_access(release_dir)
        return

    runtime = _production_runtime_user()
    runtime_grp = grp.getgrnam(_production_runtime_group()).gr_name
    release_dir = release_dir.resolve()
    api_dist = release_dir / "artifacts/api-server/dist"
    public = release_dir / "artifacts/bank-game/dist/public"

    os.chown(release_dir, 0, 0)
    os.chmod(release_dir, 0o755)

    for parent in _production_parent_paths():
        if parent.is_dir():
            _setfacl(["-m", f"u:{runtime}:--x", str(parent)])
            _setfacl(["-m", "u:www-data:--x", str(parent)])

    for root, dirs, files in os.walk(release_dir):
        root_p = Path(root)
        for d in dirs:
            p = root_p / d
            os.chown(p, 0, 0)
            os.chmod(p, 0o755 if str(p).startswith(str(public)) else 0o750)
        for f in files:
            p = root_p / f
            os.chown(p, 0, 0)
            os.chmod(p, 0o644 if str(p).startswith(str(public)) else 0o640)

    os.chmod(api_dist, 0o750)
    _traverse_acl_chain(release_dir, api_dist, runtime)
    _setfacl(["-R", "-m", f"g:{runtime_grp}:rx", str(api_dist)])
    _setfacl(["-R", "-m", f"u:{runtime}:rx", str(api_dist)])
    _setfacl(["-R", "-m", "u:www-data:---", str(api_dist)])
    os.chmod(public, 0o755)
    _traverse_acl_chain(release_dir, public, "www-data")
    _setfacl(["-R", "-m", "u:www-data:rX", str(public)])

    verify_production_release_access(release_dir)


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] != "verify-staging":
        print("usage: release_acl.py verify-staging /path/to/release", file=sys.stderr)
        raise SystemExit(2)
    verify_staging_release_access(Path(sys.argv[2]))
    print("verify_ok")