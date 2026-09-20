import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FlaskIncomeHelpModal from "@/components/v2/FlaskIncomeHelpModal";
import {
  formatFlaskWaitLabel,
  goldFlaskIntervalRows,
  greyFlaskIntervalRows,
  resolveFlaskIncomeHelpTone,
} from "./flaskIncomeHelp";
import { wallSecondsToFormVisibleT } from "./v3ExcessTFlask";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const timerSrc = readFileSync(
  join(here, "../components/v2/V3RootWaitTimer.tsx"),
  "utf8",
);
const hourSrc = readFileSync(
  join(here, "../components/v2/V3WaitTimerHourglass.tsx"),
  "utf8",
);
const modalSrc = readFileSync(
  join(here, "../components/v2/FlaskIncomeHelpModal.tsx"),
  "utf8",
);
const helpSrc = readFileSync(join(here, "flaskIncomeHelp.ts"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

describe("flask income help modal", () => {
  it("wires upper flask hit → help modal after tutorial", () => {
    expect(hourSrc).toContain('data-flask-help-hit="true"');
    expect(hourSrc).toContain("onHelpClick");
    expect(timerSrc).toContain("onHelpClick={onHelpClick}");
    expect(pageSrc).toContain("setShowFlaskIncomeHelp(true)");
    expect(pageSrc).toContain("FlaskIncomeHelpModal");
    expect(pageSrc).toContain("resolveFlaskIncomeHelpTone");
    expect(pageSrc).toContain("initialTab={flaskIncomeHelpTab}");
  });

  it("opens the matching tab for red / gold / grey flask", () => {
    expect(resolveFlaskIncomeHelpTone({ flaskGrey: true, treeCapital: 100_000 })).toBe(
      "grey",
    );
    expect(resolveFlaskIncomeHelpTone({ flaskGrey: false, treeCapital: 0 })).toBe(
      "red",
    );
    expect(
      resolveFlaskIncomeHelpTone({ flaskGrey: false, treeCapital: 100_000 }),
    ).toBe("gold");
  });

  it("explains red base wait, gold main income and grey excess backlog", () => {
    expect(helpSrc).toContain("Красная колба");
    expect(helpSrc).toContain("Базовое время");
    expect(helpSrc).toContain("Золотая колба");
    expect(helpSrc).toContain("Серая колба");
    expect(helpSrc).toContain("Основной доход");
    expect(helpSrc).toContain('tabLabel: "Красная"');
    expect(helpSrc.indexOf("Красная колба")).toBeLessThan(
      helpSrc.indexOf("Золотая колба"),
    );
    expect(modalSrc).toContain("Время на 1 игровую секунду");
    expect(modalSrc).toContain("flask-help-head");
    expect(modalSrc).toContain("flask-help-copy");
    expect(modalSrc).toContain("flask-help-modal");
    expect(modalSrc).toContain("flask-help-tabs");
    const artSrc = readFileSync(
      join(here, "../components/v2/FlaskHelpMiniArt.tsx"),
      "utf8",
    );
    expect(artSrc).toContain('type Tone = "red" | "gold" | "grey"');
    expect(artSrc).toContain("#b4533a");
  });

  it("lists 1-game-second intervals: red 60 min, gold T(K), grey T bands", () => {
    expect(formatFlaskWaitLabel(12 * 60)).toBe("12 мин");
    expect(formatFlaskWaitLabel(4 * 3600 + 4 * 60)).toBe("4 ч 4 мин");
    const grey = greyFlaskIntervalRows();
    expect(grey[0]).toEqual({ label: "1–5 с", wait: "12 мин" });
    expect(grey.some((r) => r.label === "6 с")).toBe(true);
    const t6Wait = formatFlaskWaitLabel(wallSecondsToFormVisibleT(6));
    expect(grey.find((r) => r.label === "6 с")?.wait).toBe(t6Wait);
    const gold = goldFlaskIntervalRows();
    expect(gold.some((r) => r.wait === "12 мин")).toBe(true);
    expect(gold.some((r) => r.label === "100 тыс.")).toBe(true);
  });

  it("initialTab selects the matching panel", () => {
    const greyHtml = renderToStaticMarkup(
      createElement(FlaskIncomeHelpModal, {
        initialTab: "grey",
        onClose: () => {},
      }),
    );
    expect(greyHtml).toContain('data-flask-help-tab="grey"');
    expect(greyHtml).toContain('id="flask-help-tab-grey"');
    expect(greyHtml).toMatch(
      /id="flask-help-tab-grey"[^>]*aria-selected="true"/,
    );
    expect(greyHtml).toMatch(
      /id="flask-help-tab-red"[^>]*aria-selected="false"/,
    );
    expect(greyHtml).toContain("Метелкой");

    const redHtml = renderToStaticMarkup(
      createElement(FlaskIncomeHelpModal, {
        initialTab: "red",
        onClose: () => {},
      }),
    );
    expect(redHtml).toContain('data-flask-help-tab="red"');
    expect(redHtml).toContain("60 мин");
    expect(redHtml).toMatch(
      /id="flask-help-tab-red"[^>]*aria-selected="true"/,
    );
  });

  it("tabs switch red / gold / grey panels", () => {
    expect(modalSrc).toContain("flask-help-panels");
    expect(modalSrc).toContain("flask-help-panel--inactive");
    expect(modalSrc).toContain("aria-hidden=");
    expect(modalSrc).not.toMatch(/^\s*hidden=\{/m);
    expect(cssSrc).toMatch(/\.flask-help-tabs\s*\{[^}]*grid-template-columns:\s*1fr 1fr 1fr/s);
    expect(cssSrc).toMatch(
      /\.flask-help-panel--inactive\s*\{[^}]*display:\s*none/s,
    );
  });
});
