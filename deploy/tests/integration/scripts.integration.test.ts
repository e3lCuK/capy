import { execSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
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
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
}

describe("deploy script integration", () => {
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
    ) as {
      sha256: string;
      git_sha_full: string;
    };
    const dest = join(outDir, "extracted");
    mkdirSync(dest);
    const py = run(
      `python3 "${PY_EXTRACT}" --archive "${join(outDir, "capy-release.tar")}" --dest "${dest}" --expected-sha256 "${meta.sha256}" --expected-git-sha "${meta.git_sha_full}"`,
    );
    expect(py).toContain("extract_ok");
    expect(existsSync(join(dest, "capy-manifest.json"))).toBe(true);
    expect(existsSync(join(dest, "artifacts/api-server/dist/index.mjs"))).toBe(
      true,
    );
  });

  it("rejects malicious traversal archives", () => {
    const work = mkdtempSync(join(tmpdir(), "capy-bad-"));
    temps.push(work);
    const evil = join(work, "evil.tar");
    writeFileSync(join(work, "payload"), "x");
    run(`tar -cf "${evil}" -C "${work}" --transform 's,^,artifacts/../../../tmp/,' payload`);
    const evilSha = createHash("sha256")
      .update(readFileSync(evil))
      .digest("hex");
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
    expect(result.stderr).toMatch(/extract_error/);
  });

  it("switches current before mock restart and rolls back on health failure", () => {
    const root = mkdtempSync(join(tmpdir(), "capy-act-"));
    temps.push(root);
    const lib = join(root, "lib");
    const libexec = join(root, "libexec");
    mkdirSync(libexec, { recursive: true });
    cpSync(join(SERVER, "lib/paths-staging.env"), join(lib, "paths-staging.env"));
    cpSync(join(SERVER, "libexec/common.sh"), join(libexec, "common.sh"));
    cpSync(join(SERVER, "libexec/health-check.sh"), join(libexec, "health-check.sh"));
    cpSync(
      join(SERVER, "libexec/activate-pointer-staging.sh"),
      join(libexec, "activate-pointer-staging.sh"),
    );
    cpSync(join(SERVER, "libexec/systemctl-wrapper.sh"), join(libexec, "systemctl-wrapper.sh"));
    const mockBin = join(root, "bin");
    mkdirSync(mockBin);
    writeFileSync(
      join(mockBin, "systemctl"),
      `#!/bin/sh
echo mock restart "$@" >>"${root}/systemctl.log"
exit 0
`,
    );
    writeFileSync(
      join(mockBin, "curl"),
      `#!/bin/sh
exit 22
`,
    );
    chmodSync(join(mockBin, "systemctl"), 0o755);
    chmodSync(join(mockBin, "curl"), 0o755);

    const releases = join(root, "releases/staging");
    const newRel = join(releases, "deadbeef");
    const oldRel = join(releases, "cafebabe");
    mkdirSync(join(newRel, "artifacts/api-server/dist"), { recursive: true });
    mkdirSync(join(oldRel, "artifacts/api-server/dist"), { recursive: true });
    const current = join(root, "staging/current");
    const previous = join(root, "staging/previous");
    mkdirSync(join(root, "staging"), { recursive: true });
    execSync(`ln -sfn "${oldRel}" "${current}"`);

    const paths = readFileSync(join(lib, "paths-staging.env"), "utf8")
      .replace(/\/usr\/local\/libexec\/capy/g, root)
      .replace(/\/var\/lib\/capy\/releases\/staging/g, releases)
      .replace(/\/var\/lib\/capy\/staging\/current/g, current)
      .replace(/\/var\/lib\/capy\/staging\/previous/g, previous)
      .replace(/8082/, "18082");
    writeFileSync(join(lib, "paths-staging.env"), paths);

    chmodSync(join(libexec, "activate-pointer-staging.sh"), 0o755);
    chmodSync(join(libexec, "health-check.sh"), 0o755);
    chmodSync(join(libexec, "systemctl-wrapper.sh"), 0o755);

    const result = spawnSync("bash", [join(libexec, "activate-pointer-staging.sh")], {
      env: {
        ...process.env,
        CAPY_LIB_ROOT: root,
        CAPY_HEALTH_RETRIES: "1",
        PATH: `${mockBin}:${process.env.PATH}`,
        CAPY_ACTIVATE_RELEASE_DIR: newRel,
      },
      encoding: "utf8",
    });
    expect(result.status).not.toBe(0);
    expect(execSync(`readlink -f "${current}"`, { encoding: "utf8" }).trim()).toBe(
      oldRel,
    );
    expect(readFileSync(join(root, "systemctl.log"), "utf8")).toContain("restart");
    expect(result.stderr).toMatch(/rolled back|rollback/i);
  });
});