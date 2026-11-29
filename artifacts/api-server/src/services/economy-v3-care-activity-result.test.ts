import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildV3CareActivityResult,
  parseV3CareActivityResult,
} from "./economy-v3-care-activity-result";
import { V3_CARE_SESSION_SELECT_COLUMNS } from "./economy-v3-care-columns";
import { buildEconomyV3RootsPublicState } from "./economy-v3-roots";

const snapshot = buildV3CareActivityResult({
  activity: "sun",
  presetSeconds: 25,
  skill: 1,
  xp: 100,
  income: { base: 0.02, bonus: 0.01, total: 0.03 },
  applesAwarded: 1,
  applesDiscarded: 1,
  juiceAwarded: 0,
  juiceDiscarded: 0,
  gearsAwarded: 0,
  appleProgress: 22.22,
  gearProgressAwarded: 0,
  juiceProgressAwarded: 0,
  treeGrowthAwarded: 4,
  treeGrowthRemainder: 0.5,
  playerXp: 140,
  playerLevel: 2,
});

describe("v3 care activity result snapshot", () => {
  it("copies the awarded numbers and keeps income apart from a pending pile", () => {
    expect(snapshot.produced.apples).toBe(2);
    expect(snapshot.stored.apples).toBe(1);
    expect(snapshot.discarded.apples).toBe(1);
    expect(snapshot.income).toEqual({ base: 0.02, bonus: 0.01, total: 0.03 });
    expect(snapshot.progress.apple).toBeCloseTo(22.22);
    expect(JSON.stringify(snapshot)).not.toContain("pending");
  });

  it("rejects malformed snapshots instead of throwing", () => {
    expect(parseV3CareActivityResult(null)).toBeNull();
    expect(parseV3CareActivityResult("not-json")).toBeNull();
    expect(parseV3CareActivityResult({ version: 2, activity: "sun" })).toBeNull();
    expect(parseV3CareActivityResult({ version: 1, activity: "tree" })).toBeNull();
    expect(parseV3CareActivityResult(snapshot)).toEqual(snapshot);
    expect(parseV3CareActivityResult(JSON.stringify(snapshot))).toEqual(snapshot);
  });

  it("publishes the snapshot only for a completed session", () => {
    const completed = buildEconomyV3RootsPublicState({
      v3_care_activity_kind: "sun",
      v3_care_activity_status: "completed",
      v3_care_activity_preset_seconds: 25,
      v3_care_activity_skill: 1,
      v3_care_activity_result: snapshot,
    });
    expect(completed.careSession.result).toEqual(snapshot);

    const broken = buildEconomyV3RootsPublicState({
      v3_care_activity_kind: "sun",
      v3_care_activity_status: "completed",
      v3_care_activity_preset_seconds: 25,
      v3_care_activity_skill: 1,
      v3_care_activity_result: { version: 1, activity: "nope" },
    });
    expect(broken.careSession.result).toBeNull();

    const active = buildEconomyV3RootsPublicState({
      v3_care_activity_kind: "sun",
      v3_care_activity_status: "active",
      v3_care_activity_preset_seconds: 25,
      v3_care_activity_result: snapshot,
    });
    expect(active.careSession.result).toBeNull();
  });

  it("a later state read includes the saved result, and a cleared row does not", () => {
    expect(V3_CARE_SESSION_SELECT_COLUMNS).toContain("v3_care_activity_result");
    const reloaded = buildEconomyV3RootsPublicState({
      v3_care_activity_kind: "sun",
      v3_care_activity_status: "completed",
      v3_care_activity_preset_seconds: 25,
      v3_care_activity_skill: 1,
      v3_care_activity_result: snapshot,
    });
    expect(reloaded.careSession.result).toEqual(snapshot);

    const afterAcknowledge = buildEconomyV3RootsPublicState({
      v3_care_activity_kind: null,
      v3_care_activity_status: null,
      v3_care_activity_result: null,
    });
    expect(afterAcknowledge.careSession.result).toBeNull();
  });

  it("does not attach the snapshot to the yard acknowledge path", () => {
    const yard = readFileSync(
      new URL("./economy-v2-excess-acknowledge.ts", import.meta.url),
      "utf8",
    );
    expect(yard).not.toContain("v3_care_activity_result");
  });
});
