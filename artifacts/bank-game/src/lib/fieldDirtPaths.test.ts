import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const here = __dirname;
const bgSrc = readFileSync(
  join(here, "../components/GameAreaBg.tsx"),
  "utf8",
);

describe("no dirt paths on the grass band", () => {
  it("does not paint trails to field objects", () => {
    expect(bgSrc).not.toContain("bg-dirt-paths");
    expect(bgSrc).not.toContain("bg-dirt-path");
    expect(bgSrc).not.toContain("PATH_VAULT_TREE");
    expect(bgSrc).not.toContain("BgDirtPaths");
  });
});
