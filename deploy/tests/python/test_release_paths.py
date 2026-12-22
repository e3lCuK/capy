#!/usr/bin/env python3
import tempfile
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server" / "lib"))

from release_paths import may_remove_incomplete_release, protected_release_dirs


class TestReleasePaths(unittest.TestCase):
    def test_protects_current_and_previous(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "releases"
            cur_link = Path(tmp) / "current"
            prev_link = Path(tmp) / "previous"
            root.mkdir()
            active = root / ("a" * 40)
            prev = root / ("b" * 40)
            active.mkdir()
            prev.mkdir()
            (active / ".capy-release-complete").touch()
            cur_link.symlink_to(active)
            prev_link.symlink_to(prev)
            protected = protected_release_dirs(root, cur_link, prev_link)
            self.assertIn(active.resolve(), protected)
            self.assertIn(prev.resolve(), protected)
            self.assertFalse(
                may_remove_incomplete_release(
                    active,
                    releases_root=root,
                    current=cur_link,
                    previous=prev_link,
                )
            )

    def test_incomplete_not_protected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "releases"
            cur_link = Path(tmp) / "current"
            prev_link = Path(tmp) / "previous"
            root.mkdir()
            incomplete = root / ("c" * 40)
            incomplete.mkdir()
            self.assertTrue(
                may_remove_incomplete_release(
                    incomplete,
                    releases_root=root,
                    current=cur_link,
                    previous=prev_link,
                )
            )


if __name__ == "__main__":
    unittest.main()