import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  clearV3RootWaitClocks,
  loadV3RootWaitClocks,
  persistV3RootWaitClocks,
  V3_ROOT_WAIT_CLOCKS_STORAGE_KEY,
} from "./v3RootWaitTimerClockStorage";

const storageSrc = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "v3RootWaitTimerClockStorage.ts"),
  "utf8",
);

afterEach(() => {
  clearV3RootWaitClocks();
});

describe("v3RootWaitTimerClockStorage — F5 flask clocks", () => {
  it("round-trips tree and free clocks and skips financial", () => {
    const now = 1_700_000_000_000;
    persistV3RootWaitClocks(
      new Map([
        [
          "object:sun",
          {
            source: "cycle",
            deadlineAtMs: now + 480_000,
            totalSeconds: 720,
            capturedAtMs: now,
          },
        ],
        [
          "object:water",
          {
            source: "cycle",
            deadlineAtMs: now + 2_400_000,
            totalSeconds: 3600,
            capturedAtMs: now,
          },
        ],
        [
          "financial",
          {
            source: "cycle",
            deadlineAtMs: now + 100_000,
            totalSeconds: 720,
            capturedAtMs: now,
          },
        ],
      ]),
    );
    const loaded = loadV3RootWaitClocks(now + 30_000);
    expect(V3_ROOT_WAIT_CLOCKS_STORAGE_KEY).toContain("rootWaitClocks");
    expect(loaded.get("object:sun")?.deadlineAtMs).toBe(now + 480_000);
    expect(loaded.get("object:water")?.totalSeconds).toBe(3600);
    expect(loaded.has("financial")).toBe(false);
    expect(storageSrc).toContain("localStorage");
  });

  it("keeps the free T(0) deadline after a long absence", () => {
    const now = 1_700_000_000_000;
    persistV3RootWaitClocks(
      new Map([
        [
          "object:water",
          {
            source: "cycle",
            deadlineAtMs: now + 1_800_000,
            totalSeconds: 3600,
            capturedAtMs: now,
          },
        ],
      ]),
    );
    const loaded = loadV3RootWaitClocks(now + 20 * 60 * 1000);
    expect(loaded.get("object:water")?.deadlineAtMs).toBe(now + 1_800_000);
    expect(
      ((loaded.get("object:water")?.deadlineAtMs ?? 0) - (now + 20 * 60 * 1000)) / 1000,
    ).toBeCloseTo(600, 5);
  });

  it("drops expired clocks so a finished cycle can restart", () => {
    const now = 1_700_000_000_000;
    persistV3RootWaitClocks(
      new Map([
        [
          "object:water",
          {
            source: "cycle",
            deadlineAtMs: now - 120_000,
            totalSeconds: 3600,
            capturedAtMs: now - 3_720_000,
          },
        ],
      ]),
    );
    expect(loadV3RootWaitClocks(now).size).toBe(0);
  });
});
