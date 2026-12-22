import { describe, expect, it } from "vitest";
import { DeployLock } from "../src/lock.js";
import {
  planPointerSwitch,
  releasePathsForSha,
  rollbackTarget,
} from "../src/release.js";

describe("deploy lock", () => {
  it("blocks concurrent holders", () => {
    const lock = new DeployLock();
    expect(lock.tryAcquire("a")).toBe(true);
    expect(lock.tryAcquire("b")).toBe(false);
    expect(lock.release("b")).toBe(false);
    expect(lock.release("a")).toBe(true);
    expect(lock.tryAcquire("b")).toBe(true);
  });
});

describe("release pointer", () => {
  it("plans atomic switch and rollback", () => {
    const plan = planPointerSwitch("/opt/capy/staging/releases/old", "/opt/capy/staging/releases/new");
    expect(rollbackTarget(plan)).toBe("/opt/capy/staging/releases/old");
  });

  it("maps release paths for systemd/nginx layout", () => {
    const paths = releasePathsForSha(
      {
        releasesDir: "/opt/capy/staging/releases",
        currentLink: "/opt/capy/staging/current",
        previousLink: "/opt/capy/staging/previous",
      },
      "AbCdEf1",
    );
    expect(paths.apiEntry).toContain("/artifacts/api-server/dist/index.mjs");
    expect(paths.webRoot).toContain("/artifacts/bank-game/dist/public");
  });
});

describe("health rollback scenario", () => {
  it("restores previous target after failed activation", () => {
    const previous = "/opt/capy/staging/releases/good";
    const attempted = "/opt/capy/staging/releases/bad";
    const plan = planPointerSwitch(previous, attempted);
    expect(rollbackTarget(plan)).toBe(previous);
  });
});