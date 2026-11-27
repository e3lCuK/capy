import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const gameRouteSrc = readFileSync(join(here, "game.ts"), "utf8");
const tutorialRouteSrc = readFileSync(join(here, "game-v3-tutorial.ts"), "utf8");

describe("old tutorial complete is not a server route", () => {
  it("does not register the capital-rewriting tutorial complete", () => {
    expect(gameRouteSrc).not.toContain("/game/tutorial/complete");
    expect(gameRouteSrc).not.toContain("computeTutorialCompensation");
    expect(gameRouteSrc).not.toContain("DELETE FROM income_history");
    expect(gameRouteSrc).not.toContain("vault_balance = 0");
    expect(gameRouteSrc).not.toContain("V3_TUTORIAL_COMPLETE_CLEAR_SQL");
    expect(tutorialRouteSrc).toContain('"/game/tutorial/v3/complete"');
    expect(tutorialRouteSrc).toContain("completeV3FarmTutorial");
  });

  it("new accounts start with tutorial_done FALSE", () => {
    expect(gameRouteSrc).toMatch(
      /INSERT INTO game_state[\s\S]*tutorial_done[\s\S]*FALSE/,
    );
  });
});
