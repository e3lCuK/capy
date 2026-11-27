import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "./achievements";
import {
  ACHIEVEMENT_HUB_SIZE,
  ACHIEVEMENT_MAP_CANVAS,
  ACHIEVEMENT_MAP_CENTER,
  ACHIEVEMENT_NODE_SIZE,
  achievementConditionText,
  achievementDisplayName,
  achievementMapEdges,
  achievementMapNodes,
  achievementMapStatus,
  achievementRewardView,
  preferredAchievementId,
} from "./achievementMap";

describe("achievement map layout", () => {
  const nodes = achievementMapNodes();
  const byId = new Map(nodes.map((node) => [node.id, node]));

  it("places each of the 25 achievements once", () => {
    expect(nodes).toHaveLength(25);
    expect(nodes.map((node) => node.id).sort()).toEqual(
      ACHIEVEMENTS.map((item) => item.id).sort(),
    );
  });

  it("keeps nodes and the hub from overlapping, inside the canvas", () => {
    const pad = ACHIEVEMENT_NODE_SIZE / 2 + 8;
    const points = [
      ...nodes.map((node) => ({ ...node, r: ACHIEVEMENT_NODE_SIZE / 2 })),
      {
        id: "hub",
        x: ACHIEVEMENT_MAP_CENTER,
        y: ACHIEVEMENT_MAP_CENTER,
        r: ACHIEVEMENT_HUB_SIZE / 2,
      },
    ];
    for (const node of nodes) {
      expect(node.x).toBeGreaterThanOrEqual(pad);
      expect(node.y).toBeGreaterThanOrEqual(pad);
      expect(node.x).toBeLessThanOrEqual(ACHIEVEMENT_MAP_CANVAS - pad);
      expect(node.y).toBeLessThanOrEqual(ACHIEVEMENT_MAP_CANVAS - pad);
    }
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        const distance = Math.hypot(
          points[i].x - points[j].x,
          points[i].y - points[j].y,
        );
        expect(distance).toBeGreaterThanOrEqual(points[i].r + points[j].r + 18);
      }
    }
  });

  it("draws dependency edges from prevId and a visual spoke for chain roots", () => {
    const edges = achievementMapEdges();
    expect(edges).toHaveLength(25);
    for (const item of ACHIEVEMENTS) {
      const edge = edges.find((candidate) => candidate.to === item.id);
      if (item.prevId) {
        expect(edge).toEqual({ from: item.prevId, to: item.id, kind: "dependency" });
      } else {
        expect(edge).toEqual({ from: "hub", to: item.id, kind: "branch" });
      }
    }
  });

  it("keeps яблоня, warehouse, and factory stages on one outward ray each", () => {
    for (const chain of [
      ["tree_2", "tree_3", "tree_4", "tree_5"],
      ["warehouse_2", "warehouse_3", "warehouse_4", "warehouse_5"],
      ["factory_2", "factory_3", "factory_4", "factory_5"],
    ]) {
      const angles = chain.map((id) => {
        const node = byId.get(id)!;
        return Math.atan2(
          node.y - ACHIEVEMENT_MAP_CENTER,
          node.x - ACHIEVEMENT_MAP_CENTER,
        );
      });
      for (const angle of angles) expect(angle).toBeCloseTo(angles[0], 5);
      const distance = (id: string) => {
        const node = byId.get(id)!;
        return Math.hypot(
          node.x - ACHIEVEMENT_MAP_CENTER,
          node.y - ACHIEVEMENT_MAP_CENTER,
        );
      };
      for (let i = 1; i < chain.length; i += 1) {
        expect(distance(chain[i - 1])).toBeLessThan(distance(chain[i]));
      }
    }
  });
});

describe("achievement map presentation", () => {
  it("names the apple tree and describes the existing stage rule", () => {
    const tree = ACHIEVEMENTS.find((item) => item.id === "tree_2")!;
    expect(achievementDisplayName(tree)).toBe("Яблоня II");
    expect(achievementConditionText(tree)).toBe("Довести яблоню до стадии II");
    expect(achievementDisplayName(ACHIEVEMENTS.find((item) => item.id === "warehouse_5")!)).toBe(
      "Склад V",
    );
    expect(achievementDisplayName(ACHIEVEMENTS.find((item) => item.id === "factory_3")!)).toBe(
      "Завод III",
    );
  });

  it("shows a reward only when the achievement configures one", () => {
    for (const item of ACHIEVEMENTS) {
      const view = achievementRewardView(item);
      if (item.rewardKind === "none") {
        expect(view.kind).toBe("none");
      } else {
        expect(view).toMatchObject({ kind: item.rewardKind, amount: item.reward });
      }
    }
    expect(achievementRewardView(ACHIEVEMENTS.find((item) => item.id === "days_10")!)).toEqual({
      kind: "gear",
      amount: 1,
      text: "1 шестерёнка",
    });
    expect(achievementRewardView(ACHIEVEMENTS.find((item) => item.id === "days_100")!)).toEqual({
      kind: "juice",
      amount: 1,
      text: "1 сок",
    });
  });

  it("locks only on an unclaimed predecessor and separates claim from completion", () => {
    const days10 = ACHIEVEMENTS.find((item) => item.id === "days_10")!;
    const days3 = ACHIEVEMENTS.find((item) => item.id === "days_3")!;
    const water = ACHIEVEMENTS.find((item) => item.id === "water_100")!;
    const juice = ACHIEVEMENTS.find((item) => item.id === "water_10000")!;
    expect(achievementMapStatus(days10, { total_login_days: 10 }, [], false)).toBe("locked");
    expect(achievementMapStatus(days10, { total_login_days: 10 }, ["days_3"], false)).toBe(
      "claimable",
    );
    expect(achievementMapStatus(days10, { total_login_days: 10 }, ["days_3", "days_10"], false)).toBe(
      "done",
    );
    expect(achievementMapStatus(days3, { total_login_days: 1 }, [], false)).toBe("progress");
    expect(achievementMapStatus(water, { total_water_drops: 10 }, [], false)).toBe("progress");
    expect(
      achievementMapStatus(
        juice,
        { total_water_drops: 10000 },
        ["water_100", "water_1000"],
        true,
      ),
    ).toBe("warehouse_full");
    expect(preferredAchievementId({ total_login_days: 3 }, [], false)).toBe("days_3");
  });
});
