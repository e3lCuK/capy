/**
 * Max's farmer card and the live root pulse. The old welcome / intro /
 * collect-roots cards are gone.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  isV3TutorialActivitiesInteractionLocked,
  tutorialStepAfterWelcome,
  V3_TUTORIAL_FARMER_SPEECH,
  v3TutorialOverlayConfig,
} from "./tutorialFlow";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const flowSrc = readFileSync(join(here, "tutorialFlow.ts"), "utf8");
const rootSrc = readFileSync(
  join(here, "../components/v2/EconomyV3RootSystem.tsx"),
  "utf8",
);

describe("tutorial v3 welcome + root pulse visuals", () => {
  it("shows Max's plant card and not the old welcome or complete cards", () => {
    expect(pageSrc).not.toContain(">Ухаживайте за деревом<");
    expect(pageSrc).not.toContain("tutorial-welcome-overlay");
    expect(pageSrc).not.toContain("Начать обучение");
    expect(pageSrc).not.toContain("tutorial-welcome-steps");
    expect(pageSrc).toContain("tutorialStepAfterWelcome");
    expect(pageSrc).toContain("V3_TUTORIAL_FARMER_SPEECH");
    expect(pageSrc).not.toContain("Обучение пройдено!");
    expect(pageSrc).not.toContain("tutorial-complete-overlay");
    expect(cssSrc).not.toContain(".tutorial-complete-icon");
    expect(cssSrc).not.toContain("v3-tutorial-fast-fill");
    expect(flowSrc).not.toContain("V3_TUTORIAL_CARE_OVERLAY");
    expect(flowSrc).not.toContain("V3_TUTORIAL_FAST_FILL_OVERLAY");
    expect(tutorialStepAfterWelcome(true)).toBe("plant-sprout");
    expect(v3TutorialOverlayConfig("plant-sprout")).toEqual(
      V3_TUTORIAL_FARMER_SPEECH[0],
    );
  });

  it("keeps the live collect pulse and leaves tutorial highlight unset", () => {
    expect(rootSrc).toContain("collectPulseKind");
    expect(rootSrc).toContain("v3-root--tutorial-pulse");
    expect(cssSrc).toContain("v3-root-collect-pulse");
    expect(cssSrc).toMatch(
      /\.v3-root--tutorial-pulse \.v3-root-segment\s*\{[\s\S]*?v3-root-collect-pulse/,
    );
    expect(cssSrc).toMatch(
      /@keyframes v3-root-collect-pulse[\s\S]*?scale\(1\.02\)/,
    );
    expect(cssSrc).toMatch(
      /\.v3-root--tutorial-pulse\s*\{[\s\S]*?outline:\s*none/,
    );
    expect(rootSrc).toContain(
      'tutorialPulse && !metelkaLocked ? "v3-root--tutorial-pulse" : ""',
    );
    expect(rootSrc).toContain("recommendedV3RootToCollect");
    expect(pageSrc).toContain("tutorialHighlightRoot={null}");
    expect(flowSrc).not.toContain("function tutorialHighlightRoot");
    expect(flowSrc).not.toContain("nextV3TutorialStepAfterRootTransfer");
  });

  it("locks Care for the whole plant tutorial and unlocks it after finish", () => {
    expect(isV3TutorialActivitiesInteractionLocked("plant-sprout", false)).toBe(
      true,
    );
    expect(isV3TutorialActivitiesInteractionLocked("plant-sprout", true)).toBe(
      false,
    );
    expect(isV3TutorialActivitiesInteractionLocked(null, false)).toBe(false);
  });

  it("keeps capital and tree info locked until tutorialDone", () => {
    expect(pageSrc).toContain("showSkyChest");
    expect(pageSrc).toContain("const showSkyChest = !tutorialDone");
    expect(pageSrc).toContain("tree-wrapper--tutorial-locked");
    expect(pageSrc).toContain("if (!tutorialDone) return;");
    expect(pageSrc).toContain("setShowFieldGuide(true)");
    expect(cssSrc).toContain(".tree-wrapper--tutorial-locked");
    expect(cssSrc).toMatch(
      /\.tree-wrapper--tutorial-locked[\s\S]*?pointer-events:\s*none/,
    );
  });
});
