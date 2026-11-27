import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("old tutorial compensation is not wired into the server", () => {
  it("game routes do not award idle APR or rewrite income history", () => {
    const gameSrc = readFileSync(join(here, "../routes/game.ts"), "utf8");
    const tutorialSrc = readFileSync(
      join(here, "../routes/game-v3-tutorial.ts"),
      "utf8",
    );
    expect(gameSrc).not.toContain("computeTutorialCompensation");
    expect(gameSrc).not.toContain("economy-v3-tutorial-compensation");
    expect(tutorialSrc).not.toContain("computeTutorialCompensation");
    expect(gameSrc).not.toContain("DELETE FROM income_history");
    expect(tutorialSrc).not.toContain("DELETE FROM income_history");
    expect(tutorialSrc).toContain("completeV3FarmTutorial");
  });
});
