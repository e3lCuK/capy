import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const here = __dirname;
const bgSrc = readFileSync(
  join(here, "../components/GameAreaBg.tsx"),
  "utf8",
);
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

describe("field bushes removed", () => {
  it("does not render bush sprites on the grass band", () => {
    expect(bgSrc).not.toContain("BgBush");
    expect(bgSrc).not.toContain("game-area-bg-bush");
    expect(bgSrc).not.toContain("bg-bush-left");
    expect(bgSrc).not.toContain("BgFlower");
    expect(bgSrc).not.toContain("BgBird");
    expect(bgSrc).not.toContain("BgButterfly");
    expect(bgSrc).not.toContain("purchasedItems");
    expect(cssSrc).not.toContain(".game-area-bg-bush");
    expect(cssSrc).not.toContain(".bg-bush-left");
    expect(cssSrc).not.toContain("bg-bush-sway");
    expect(cssSrc).not.toContain("--field-bush-inset");
    expect(cssSrc).not.toContain("bg-birds-float");
    expect(cssSrc).not.toContain("bg-butterfly-float");
    expect(cssSrc).not.toContain("bg-flower-nod");
  });
});
