import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const here = __dirname;
const bgSrc = readFileSync(
  join(here, "../components/GameAreaBg.tsx"),
  "utf8",
);
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

describe("no water on the play field", () => {
  it("does not cut shore bays or paint water", () => {
    expect(bgSrc).not.toContain("BgShoreBay");
    expect(bgSrc).not.toContain("bg-shore-water");
    expect(bgSrc).not.toContain("SHORE_LEFT");
    expect(bgSrc).not.toContain("SHORE_RIGHT");
    expect(bgSrc).not.toContain("GRASS_LAND");
    expect(bgSrc).not.toContain("#3d8fd4");
    expect(bgSrc).not.toContain("ISO_WATER");
    expect(bgSrc).not.toContain("pier");
    expect(cssSrc).toContain("--field-prop-inset: 28px");
  });
});
