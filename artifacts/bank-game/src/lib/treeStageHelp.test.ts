import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  describeCurrentTreeGrowth,
  mmUntilNextTreeStage,
  treeStageRangeLabel,
} from "./treeStageHelp";

const pageSrc = readFileSync(
  resolve(__dirname, "../pages/GamePage.tsx"),
  "utf8",
);
const modalSrc = readFileSync(
  resolve(__dirname, "../components/v2/FarmStagesHelpModal.tsx"),
  "utf8",
);

describe("tree stage help copy", () => {
  it("names the current stage and how much mm remains", () => {
    expect(describeCurrentTreeGrowth(40).headline).toContain("стадия I");
    expect(describeCurrentTreeGrowth(40).headline).toContain("4.0 см");
    expect(describeCurrentTreeGrowth(40).nextLine).toContain("стадии II");
    expect(mmUntilNextTreeStage(40).remainingMm).toBe(10);
    expect(describeCurrentTreeGrowth(850).nextLine).toContain("максимальной");
    expect(treeStageRangeLabel(0)).toContain("0 мм");
    expect(treeStageRangeLabel(4)).toContain("85.0 см");
  });

  it("modal shows current stage and ranges without extra hint copy", () => {
    expect(pageSrc).toContain("FieldGuideModal");
    expect(pageSrc).toContain("growthTab={farmStagesHelpInitialTab(viewMode)}");
    expect(modalSrc).toContain("describeCurrentTreeGrowth");
    expect(modalSrc).toContain("treeStageRangeLabel");
    expect(modalSrc).toContain("data-tree-stage-now");
    expect(modalSrc).not.toContain("TREE_STAGE_GROWTH_HINT");
    expect(modalSrc).not.toContain("growthNow.nextLine");
  });
});
