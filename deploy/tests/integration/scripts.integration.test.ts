import { execSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const REPO = resolve(import.meta.dirname, "../../..");
const SERVER = join(REPO, "deploy/server");
const PACKAGE_SCRIPT = join(REPO, "deploy/ci/package-artifact.sh");
const PY_EXTRACT = join(SERVER, "lib/safe_extract.py");

function run(cmd: string) {
  return execSync(cmd, {
    cwd: REPO,
    timeout: 90_000,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
}

describe("deploy script integration (non-privileged)", () => {
  const temps: string[] = [];
  afterEach(() => {
    for (const dir of temps.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("accepts archives from package-artifact.sh via safe_extract.py", () => {
    const outDir = mkdtempSync(join(tmpdir(), "capy-art-"));
    temps.push(outDir);
    const apiDist = join(REPO, "artifacts/api-server/dist/index.mjs");
    if (!existsSync(apiDist)) {
      run(`bash -lc 'cd "${join(REPO, "artifacts/api-server")}" && node ./build.mjs'`);
      run(
        `bash -lc 'cd "${join(REPO, "artifacts/bank-game")}" && pnpm exec vite build --config vite.config.ts'`,
      );
    }
    run(`bash "${PACKAGE_SCRIPT}" "${outDir}"`);
    const meta = JSON.parse(
      readFileSync(join(outDir, "capy-release.meta.json"), "utf8"),
    ) as { sha256: string; git_sha_full: string };
    const dest = join(outDir, "extracted");
    mkdirSync(dest);
    const py = run(
      `python3 "${PY_EXTRACT}" --archive "${join(outDir, "capy-release.tar")}" --dest "${dest}" --expected-sha256 "${meta.sha256}" --expected-git-sha "${meta.git_sha_full}"`,
    );
    expect(py).toContain("extract_ok");
  }, 120_000);

  it("rejects malicious traversal archives", () => {
    const work = mkdtempSync(join(tmpdir(), "capy-bad-"));
    temps.push(work);
    const evil = join(work, "evil.tar");
    writeFileSync(join(work, "payload"), "x");
    run(`tar -cf "${evil}" -C "${work}" --transform 's,^,artifacts/../../../tmp/,' payload`);
    const evilSha = createHash("sha256").update(readFileSync(evil)).digest("hex");
    const dest = join(work, "out");
    mkdirSync(dest);
    const result = spawnSync(
      "python3",
      [
        PY_EXTRACT,
        "--archive",
        evil,
        "--dest",
        dest,
        "--expected-sha256",
        evilSha,
        "--expected-git-sha",
        "0".repeat(40),
      ],
      { encoding: "utf8" },
    );
    expect(result.status).not.toBe(0);
  });
});