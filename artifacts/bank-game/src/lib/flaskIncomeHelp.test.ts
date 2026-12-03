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
const guideSrc = readFileSync(
  join(here, "../components/v2/FieldGuideModal.tsx"),
  "utf8",
);
const helpSrc = readFileSync(join(here, "flaskIncomeHelp.ts"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

describe("flask income help modal", () => {
  it("opens flask help from the left column, not the upper bulb", () => {
    expect(hourSrc).not.toContain('data-flask-help-hit="true"');
    expect(hourSrc).not.toContain("onHelpClick");
    expect(timerSrc).not.toContain("onHelpClick={onHelpClick}");
    expect(pageSrc).toContain('data-field-guide-btn="true"');
    expect(pageSrc).toContain('aria-label="Справочник"');
    expect(pageSrc).toContain("setShowFieldGuide(true)");
    expect(pageSrc).toContain("FieldGuideModal");
    expect(pageSrc).toContain("resolveFlaskIncomeHelpTone");
    expect(pageSrc).toContain("flaskTab={resolveFlaskIncomeHelpTone");
    expect(guideSrc).toContain("FlaskIncomeHelpModal");
    expect(guideSrc).toContain('label: "Экономика"');
    expect(pageSrc).not.toContain("onHelpClick=");
    expect(pageSrc).not.toContain('data-field-flask-help-btn="true"');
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
    expect(helpSrc).toContain('title: "Без капитала"');
    expect(helpSrc).toContain("Базовая скорость");
    expect(helpSrc).toContain('title: "С капиталом"');
    expect(helpSrc).toContain('title: "Избыток"');
    expect(helpSrc).toContain("Ускоренное производство");
    expect(helpSrc).toContain("ускоряет накопление энергии");
    expect(helpSrc).toContain("денежное вознаграждение");
    expect(helpSrc).toContain("не приносит денежного вознаграждения");
    expect(helpSrc).toContain("только в сейфе");
    expect(helpSrc).toContain("доступна от 5 секунд");
    expect(helpSrc).not.toContain("100 тыс.");
    expect(helpSrc).not.toContain("1 млн");
    expect(helpSrc).not.toContain("Производство работает с быстрее.");
    expect(helpSrc).toContain('tabLabel: "Без капитала"');
    expect(helpSrc).toContain('tabLabel: "С капиталом"');
    expect(helpSrc).toContain('tabLabel: "Избыток"');
    expect(helpSrc.indexOf('title: "Без капитала"')).toBeLessThan(
      helpSrc.indexOf('title: "С капиталом"'),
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
    expect(gold.map((r) => r.label.replace(/\s/g, " "))).toEqual([
      "1 000 ₽",
      "2 000 ₽",
      "5 000 ₽",
      "10 000 ₽",
    ]);
    expect(gold.map((r) => r.wait)).toEqual([
      "≈ 16 мин",
      "≈ 14 мин",
      "≈ 13 мин",
      "12 мин",
    ]);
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
    expect(greyHtml).toContain("Производство");
    expect(greyHtml).toContain("Избыток");
    expect(greyHtml).toMatch(
      /id="flask-help-tab-grey"[^>]*aria-selected="true"/,
    );
    expect(greyHtml).toMatch(
      /id="flask-help-tab-production"[^>]*aria-selected="false"/,
    );
    expect(greyHtml).not.toContain('id="flask-help-tab-red"');
    expect(greyHtml).toContain("Метёлку");
    expect(greyHtml).toContain("от 5 секунд");
    expect(greyHtml).toContain("10 000 ₽");
    expect(greyHtml).not.toContain("100 тыс.");

    const redHtml = renderToStaticMarkup(
      createElement(FlaskIncomeHelpModal, {
        initialTab: "red",
        onClose: () => {},
      }),
    );
    expect(redHtml).toContain('data-flask-help-tab="red"');
    expect(redHtml).toContain("60 мин");
    expect(redHtml).toContain("Без капитала");
    expect(redHtml).toContain("С капиталом");
    expect(redHtml).toMatch(
      /id="flask-help-tab-production"[^>]*aria-selected="true"/,
    );
    expect(redHtml).toMatch(
      /id="flask-help-tab-red"[^>]*aria-selected="true"/,
    );
    expect(redHtml).toMatch(
      /id="flask-help-tab-gold"[^>]*aria-selected="false"/,
    );
  });

  it("tabs switch red / gold / grey panels", () => {
    expect(modalSrc).toContain("flask-help-panels");
    expect(modalSrc).toContain("flask-help-panel--inactive");
    expect(modalSrc).toContain("aria-hidden=");
    expect(modalSrc).not.toMatch(/^\s*hidden=\{/m);
    expect(cssSrc).toMatch(/\.flask-help-tabs\s*\{[^}]*grid-template-columns:\s*1fr 1fr;/s);
    expect(cssSrc).toMatch(
      /\.flask-help-panel--inactive\s*\{[^}]*display:\s*none/s,
    );
  });
});
