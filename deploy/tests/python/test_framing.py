#!/usr/bin/env python3
import hashlib
import io
import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server" / "lib"))

from deploy_framing import FramingError, read_deploy_stream


class TestFraming(unittest.TestCase):
    def test_round_trip(self) -> None:
        payload = b"abc"
        digest = hashlib.sha256(payload).hexdigest().encode("ascii")
        header = (
            b"CAPY_DEPLOY_V1\n"
            b"target=staging\n"
            b"git_sha=" + b"a" * 40 + b"\n"
            b"sha256=" + digest + b"\n"
            b"size=3\n"
            b"\n"
            + payload
        )
        buf = io.BytesIO(header)
        h, payload = read_deploy_stream(buf, allowed_target="staging")
        self.assertEqual(len(payload), 3)
        self.assertEqual(h.size_bytes, 3)

    def test_wrong_role(self) -> None:
        p = b"x"
        d = hashlib.sha256(p).hexdigest().encode("ascii")
        data = (
            b"CAPY_DEPLOY_V1\n"
            b"target=production\n"
            b"git_sha=" + b"a" * 40 + b"\n"
            b"sha256=" + d + b"\n"
            b"size=1\n"
            b"\n"
            + p
        )
        with self.assertRaises(FramingError):
            read_deploy_stream(io.BytesIO(data), allowed_target="staging")

    def test_truncated_payload(self) -> None:
        data = (
            b"CAPY_DEPLOY_V1\n"
            b"target=staging\n"
            b"git_sha=" + b"a" * 40 + b"\n"
            b"sha256=" + b"b" * 64 + b"\n"
            b"size=10\n"
            b"\n"
            b"short"
        )
        with self.assertRaises(FramingError):
            read_deploy_stream(io.BytesIO(data), allowed_target="staging")


if __name__ == "__main__":
    unittest.main()