import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

describe("object windows hide Max", () => {
  it("uses the open object window as the only dialog gate", () => {
    const gate = pageSrc.slice(
      pageSrc.indexOf("const tutorialObjectWindowOpen ="),
      pageSrc.indexOf("const tutorialSpeechCovered ="),
    );
    expect(gate).toContain('viewMode === "vault"');
    expect(gate).toContain('viewMode === "care"');
    expect(gate).toContain('viewMode === "warehouse"');
    expect(gate).toContain('viewMode === "factory"');
    expect(gate).toContain('viewMode === "dvorishche"');
    expect(pageSrc).toContain(
      "const tutorialSpeechCovered = tutorialObjectWindowOpen;",
    );
    expect(pageSrc).not.toContain("appleRewardSpeechStays");

    const farmerAt = pageSrc.indexOf('data-tutorial-farmer="true"');
    const farmer = pageSrc.slice(farmerAt - 700, farmerAt);
    expect(farmer).toContain("!tutorialSpeechCovered");

    const dialog = pageSrc.slice(
      pageSrc.indexOf("if (tutorialSpeechCovered) return null;"),
      pageSrc.indexOf("tutorial-intro-overlay"),
    );
    expect(dialog.indexOf("if (tutorialSpeechCovered) return null;")).toBe(0);
    for (const name of [
      "tourCfg",
      "redistributeCfg",
      "yardCfg",
      "factoryCfg",
      "appleCfg",
    ]) {
      const branch = dialog.slice(dialog.indexOf(`const ${name} =`));
      expect(branch).toContain("!tutorialSpeechCovered");
    }
    expect(dialog).toContain("tutorialSpeechCovered ||");
  });

  it("does not finish the apple-care step just because the tree window opened", () => {
    const openAt = pageSrc.indexOf(
      'if (viewMode !== "care" || skyHudClosed || suppressCareSky) return;',
    );
    const openTree = pageSrc.slice(openAt, openAt + 500);
    expect(openTree).toContain("setStage8TreeOpened(true)");
    expect(openTree).not.toContain("setAppleSpeechIndex");
    expect(openTree).not.toContain("setFactorySpeechIndex");
  });
});
