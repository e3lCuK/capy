import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readSource } from "@/test/readSource";
import { resolve } from "node:path";
import DvorishcheWindow from "@/components/v2/DvorishcheWindow";

const pageSrc = readSource(resolve(__dirname, "../../pages/GamePage.tsx"));
const cssSrc = readSource(resolve(__dirname, "../../bank.css"));

function render(overrides: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(DvorishcheWindow, {
      onClose: () => {},
      reserveSeconds: 0,
      accumulatedSeconds: 5,
      transferEnabled: false,
      onCollectCell: () => true,
      onActivate: () => {},
      onResultContinue: () => {},
      ...overrides,
    }),
  );
}

describe("DvorishcheWindow", () => {
  it("shows the yard card without an object-progress row", () => {
    const html = render();
    expect(html).toContain('data-dvorishche-object-window="true"');
    expect(html).toContain("warehouse-window");
    expect(html).toContain("Дворище");
    expect(html).not.toContain("Дворище I");
    expect(html).not.toContain("Дворище II");
    expect(html).toContain("dvorishche-field.webp");
    expect(html).not.toContain("Вложено");
    expect(html).not.toContain("farm-capital-coins.webp");
    expect(html).toContain("Накопление энергии");
    expect(html).toContain('data-energy-tone="gray"');
    expect(html).toContain("energy-lightning-gray.webp");
    expect(html).not.toContain("warehouse-lightning.webp");
    expect(html).toContain('data-dvorishche-energy-cell="4"');
    expect(html).not.toContain('data-dvorishche-energy-cell="5"');
    expect(html).toContain("Накоплено");
    expect(html).toContain("5 / 25 с");
    expect(html).toContain("Убраться");
    expect(html).toContain("warehouse-window-activate--ready");
    expect(html).toContain("dvorishche-activate-broom.webp");
    expect(html).not.toContain("Прогресс до следующего");
    expect(html).not.toContain("Вода");
    expect(html).not.toContain("Полив");
    expect(html).not.toContain(">Уход<");
  });

  it("keeps Убраться gray until excess accumulation reaches 5 seconds", () => {
    const below = render({ accumulatedSeconds: 4, activateDisabled: false });
    expect(below).not.toContain("warehouse-window-activate--ready");
    expect(below).toContain("disabled");
    const ready = render({ accumulatedSeconds: 5, activateDisabled: false });
    expect(ready).toContain("warehouse-window-activate--ready");
    expect(ready).not.toContain("disabled");
    expect(cssSrc).toContain(
      ".dvorishche-window .warehouse-window-activate:not(.warehouse-window-activate--ready)::before {\n  filter: grayscale(1) brightness(0.75);",
    );
    expect(cssSrc).not.toContain(
      ".dvorishche-window .warehouse-window-activate--ready::before",
    );
    expect(cssSrc).toContain(
      ".dvorishche-window .warehouse-window-activate--ready {\n  animation: none;\n  filter: none;\n}",
    );
    const afterActivity = render({
      accumulatedSeconds: 0,
      activateDisabled: true,
    });
    expect(afterActivity).toContain(">Убраться<");
    expect(afterActivity).toContain('data-dvorishche-activate-action="start"');
    expect(afterActivity).not.toContain(">Уход<");
    expect(afterActivity).not.toContain('data-dvorishche-activate-action="shovel"');
    expect(afterActivity).toContain("disabled");
  });

  it("puts debug-staged seconds in the cells and leaves the bar at the collected reserve", () => {
    const html = render({
      accumulatedSeconds: 0,
      stagedCellSeconds: 5,
      transferEnabled: true,
    });
    expect(html).toContain('data-dvorishche-energy-fill="1.00"');
    expect(html).toContain('data-dvorishche-energy-fill="0.00"');
    expect(html).toContain("0 / 25 с");
    expect(html).not.toContain("5 / 25 с");
  });

  it("keeps the existing yard handlers", () => {
    expect(pageSrc).toContain("<DvorishcheWindow");
    expect(pageSrc).not.toContain("investedLabel={formatFarmCapitalAmount(farmCapital.total)}");
    expect(pageSrc).toContain("onCollectCell={(seconds) =>");
    expect(pageSrc).toContain("transferDvorishcheExcessToMetelka(seconds)");
    expect(pageSrc).toContain("void handleStartMetelka()");
    expect(pageSrc).not.toContain("shovelPending=");
    expect(pageSrc).not.toContain("onShovel=");
    expect(pageSrc).toContain("resolveYardActivitySurface");
    expect(pageSrc).toContain("void handleClaimMetelkaPendingReward()");
    expect(pageSrc).toContain("void handleAcknowledgeExcessResult()");
    expect(pageSrc).toContain('enterFieldMode("dvorishche")');
    expect(cssSrc).toContain('data-dvorishche-window="true"');
    expect(cssSrc).toContain(".dvorishche-window {\n  min-height: 0;");
    const portrait = cssSrc.indexOf("@media (max-width: 520px)");
    const landscape = cssSrc.indexOf(
      "@media (max-width: 900px) and (max-height: 500px)",
    );
    const portraitBlock = cssSrc.slice(portrait, landscape);
    expect(portraitBlock).not.toMatch(
      /\[data-dvorishche-window="true"\] \.v3-sky-row \{\s*align-items:\s*flex-start;/,
    );
    expect(portraitBlock).toMatch(
      /\[data-factory-window="true"\] \.v3-sky-row \{\s*align-items:\s*flex-start;/,
    );
    expect(cssSrc.slice(landscape)).not.toMatch(
      /\[data-dvorishche-window="true"\] \.v3-sky-row \{\s*top:[\s\S]*?align-items:\s*flex-start;/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots:is\(\s*\[data-apple-window="true"\],\s*\[data-field-mode="warehouse"\],\s*\[data-factory-window="true"\],\s*\[data-dvorishche-window="true"\]\s*\) \.v3-sky-row,\s*\.game-area--v3-roots \.v3-sky-row\[data-v3-sky-vault="true"\]\s*\{[\s\S]*?align-items:\s*center;/,
    );
  });
});
