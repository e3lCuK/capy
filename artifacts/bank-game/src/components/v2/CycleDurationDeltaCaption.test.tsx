import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import CycleDurationDeltaCaption, {
  formatCycleDurationDelta,
} from "./CycleDurationDeltaCaption";

describe("cycle duration delta caption", () => {
  it("formats the control examples and stays hidden at zero", () => {
    expect(formatCycleDurationDelta(-2880)).toBe("\u221248:00");
    expect(formatCycleDurationDelta(2880)).toBe("+48:00");
    expect(formatCycleDurationDelta(3661)).toBe("+61:01");
    expect(formatCycleDurationDelta(0)).toBeNull();
    expect(formatCycleDurationDelta(null)).toBeNull();
  });

  it("uses a quieter sign and no extra words", () => {
    const shorter = renderToStaticMarkup(
      <CycleDurationDeltaCaption seconds={-2880} />,
    );
    expect(shorter).toContain('data-cycle-duration-delta="shorter"');
    expect(shorter).toContain("\u221248:00");
    expect(shorter).not.toContain("мин");
    const longer = renderToStaticMarkup(
      <CycleDurationDeltaCaption seconds={2880} />,
    );
    expect(longer).toContain('data-cycle-duration-delta="longer"');
    expect(longer).toContain("+48:00");
    expect(
      renderToStaticMarkup(<CycleDurationDeltaCaption seconds={0} />),
    ).toBe("");
    expect(
      renderToStaticMarkup(<CycleDurationDeltaCaption seconds={null} />),
    ).toBe("");
  });

  it("is the same caption under the apple, warehouse, and factory timers", () => {
    const root = resolve(__dirname);
    for (const file of [
      "AppleTreeWindow.tsx",
      "WarehouseWindow.tsx",
      "FactoryWindow.tsx",
    ]) {
      const src = readFileSync(resolve(root, file), "utf8");
      expect(src).toContain("CycleDurationDeltaCaption");
      expect(src).toContain("cycleDurationDeltaSeconds");
    }
    const page = readFileSync(
      resolve(__dirname, "../../pages/GamePage.tsx"),
      "utf8",
    );
    expect(page).toContain("cycleDurationDeltas?.tree");
    expect(page).toContain("cycleDurationDeltas?.storage");
    expect(page).toContain("cycleDurationDeltas?.juice");
  });
});
