import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ProductionProgressGain, {
  formatProductionProgressGain,
  recoverProductionProgressFraction,
} from "@/components/v2/ProductionProgressGain";

describe("production progress gain", () => {
  it("prints the awarded share, including a full cycle and more than one", () => {
    expect(formatProductionProgressGain(0)).toBe("");
    expect(formatProductionProgressGain(0.004)).toBe("+1%");
    expect(formatProductionProgressGain(0.01)).toBe("+1%");
    expect(formatProductionProgressGain(0.25)).toBe("+25%");
    expect(formatProductionProgressGain(0.8)).toBe("+80%");
    expect(formatProductionProgressGain(1)).toBe("+100%");
    expect(formatProductionProgressGain(1.5)).toBe("+150%");
    expect(formatProductionProgressGain(4.89)).toBe("+489%");
  });

  it("keeps the award when the cycle wraps instead of subtracting the readout", () => {
    expect(
      recoverProductionProgressFraction({ before: 87, after: 7, whole: 1 }),
    ).toBeCloseTo(0.2);
    expect(
      recoverProductionProgressFraction({ before: 80, after: 10, whole: 1 }),
    ).toBeCloseTo(0.3);
    expect(
      recoverProductionProgressFraction({ before: 10, after: 90, whole: 0 }),
    ).toBeCloseTo(0.8);
    expect(
      recoverProductionProgressFraction({ before: 50, after: 50, whole: 2 }),
    ).toBeCloseTo(2);
    expect(
      recoverProductionProgressFraction({ before: 40, after: 40, whole: 0 }),
    ).toBe(0);
    expect(
      recoverProductionProgressFraction({
        before: Number.NaN,
        after: 10,
        whole: 1,
      }),
    ).toBe(0);
  });

  it("renders one muted label and nothing when the action added no progress", () => {
    const shown = renderToStaticMarkup(
      createElement(ProductionProgressGain, { fraction: 0.8 }),
    );
    expect(shown).toBe(
      '<span class="production-progress-gain" data-production-progress-gain="true">+80%</span>',
    );
    expect(
      renderToStaticMarkup(createElement(ProductionProgressGain, { fraction: 0 })),
    ).toBe("");
  });
});
