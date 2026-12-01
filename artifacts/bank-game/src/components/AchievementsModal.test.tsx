import { createElement } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AchievementsModal, { AchievementsMap } from "./AchievementsModal";
import { ACHIEVEMENTS, type AchievementCounts } from "@/lib/achievements";

const modalSrc = readFileSync(resolve(__dirname, "AchievementsModal.tsx"), "utf8");
const cssSrc = readFileSync(resolve(__dirname, "../bank.css"), "utf8");

const counts: AchievementCounts = {
  tutorial_done: 1,
  total_login_days: 7,
  total_water_drops: 40,
  total_sun_catches: 0,
  total_leaf_picks: 100,
  tree_stage: 2,
  warehouse_stage: 1,
  factory_stage: 1,
};

function renderMap(
  props: Partial<Parameters<typeof AchievementsMap>[0]> = {},
) {
  return renderToStaticMarkup(
    createElement(AchievementsMap, {
      counts,
      claimed: ["tutorial_1", "tree_2"],
      warehouseFull: false,
      claiming: null,
      selectedId: "days_10",
      onSelect: () => {},
      onClaim: () => {},
      ...props,
    }),
  );
}

function button(html: string, id: string): string {
  const match = html.match(
    new RegExp(`<button[^>]*data-achievement-id="${id}"[\\s\\S]*?</button>`),
  );
  expect(match, id).toBeTruthy();
  return match![0];
}

function detail(html: string): string {
  const match = html.match(/<aside[\s\S]*?<\/aside>/);
  expect(match).toBeTruthy();
  return match![0];
}

describe("achievements map", () => {
  it("keeps the modal shell and drops the old card list", () => {
    expect(modalSrc).toContain("export function AchievementsPanel");
    expect(modalSrc).toContain('data-achievements-panel="true"');
    expect(modalSrc).toContain('export { ACHIEVEMENTS } from "@/lib/achievements"');
    expect(modalSrc).toContain("ach-map-modal");
    expect(modalSrc).toContain("inc-modal-close-btn");
    expect(modalSrc).not.toContain("help-modal");
    expect(modalSrc).not.toContain("ach-item");
    expect(modalSrc).not.toContain("ACHIEVEMENT_TIER_LABELS");
    const shell = renderToStaticMarkup(
      createElement(AchievementsModal, {
        onClose: () => {},
        onClaimed: () => {},
      }),
    );
    expect(shell).toContain("Достижения");
    expect(shell).toContain('aria-label="Закрыть"');
    expect(shell).toContain("Загрузка…");
    expect(shell).toContain("help-overlay");
    expect(shell).not.toContain("help-modal");
  });

  it("keeps the selected-building card horizontal", () => {
    expect(cssSrc).toMatch(/\.ach-map-detail \{[\s\S]*?flex-direction: row;/);
    expect(cssSrc).not.toMatch(
      /@media \(max-width: 760px\) \{[\s\S]*?\.ach-map-detail \{[\s\S]*?flex-direction: column/,
    );
  });

  it("draws all 25 achievements and updates the side panel from the selected node", () => {
    const html = renderMap();
    expect(html.match(/data-achievement-id="/g)).toHaveLength(25);
    expect(html.match(/data-achievement-edge="/g)).toHaveLength(25);
    expect(html).toContain('data-achievement-edge-kind="dependency"');
    expect(html).toContain('data-achievement-edge-kind="branch"');
    expect(html).not.toContain("ach-item");
    expect(html).not.toContain("🌳");
    expect(html).toContain("Яблоня");

    const locked = button(html, "days_10");
    expect(locked).toContain('data-achievement-status="locked"');
    expect(locked).toContain("hud-lock.webp");
    expect(locked).not.toContain("hud-check.webp");

    const open = button(html, "water_100");
    expect(open).toContain('data-achievement-status="progress"');
    expect(open).not.toContain("hud-lock.webp");

    const ready = button(html, "days_3");
    expect(ready).toContain('data-achievement-status="claimable"');
    expect(ready).toContain("ach-map-ready-glow");
    expect(ready).not.toContain("hud-check.webp");
    expect(ready).not.toContain("hud-lock.webp");
    expect(open).not.toContain("ach-map-ready-glow");
    expect(locked).not.toContain("ach-map-ready-glow");

    const done = button(html, "tutorial_1");
    expect(done).toContain('data-achievement-status="done"');
    expect(done).toContain("hud-check.webp");
    expect(done).not.toContain("ach-map-ready-glow");

    const panel = detail(html);
    expect(panel).toContain('data-achievement-detail="days_10"');
    expect(panel).toContain("10 дней в игре");
    expect(panel).toContain("Зайти в игру 10 дней");
    expect(panel).toContain("7 / 10");
    expect(panel).not.toContain("шестерёнка");
    expect(panel).not.toContain("сок");
    expect(panel).toContain("Сначала получите «3 дня в игре»");
    expect(panel).not.toContain("Получить");
    expect(panel).not.toContain("Получено");
  });

  it("does not show a reward in the detail panel", () => {
    const simple = detail(renderMap({ selectedId: "days_3" }));
    expect(simple).toContain("Получить");
    expect(simple).not.toContain("data-achievement-reward");
    expect(simple).not.toContain("шестерёнка");
    expect(simple).not.toContain("сок");
    expect(simple).toContain("7 / 3");

    const gear = detail(renderMap({ selectedId: "tree_3" }));
    expect(gear).toContain("Яблоня III");
    expect(gear).toContain("Довести яблоню до стадии III");
    expect(gear).toContain("2 / 3");
    expect(gear).not.toContain("data-achievement-reward");
    expect(gear).not.toContain("шестерёнка");
    expect(gear).not.toContain("Получить");

    const juice = detail(renderMap({
      selectedId: "water_10000",
      claimed: ["water_100", "water_1000"],
      counts: { ...counts, total_water_drops: 10000 },
      warehouseFull: false,
    }));
    expect(juice).not.toContain("data-achievement-reward");
    expect(juice).not.toContain("сок");
    expect(juice).toContain("Получить");
    expect(juice).not.toContain("Склад полон");

    const blocked = detail(renderMap({
      selectedId: "water_10000",
      claimed: ["water_100", "water_1000"],
      counts: { ...counts, total_water_drops: 10000 },
      warehouseFull: true,
    }));
    expect(blocked).not.toContain("сок");
    expect(blocked).toContain("Склад полон");
    expect(blocked).not.toContain("Получить");
    expect(button(renderMap({
      selectedId: "water_10000",
      claimed: ["water_100", "water_1000"],
      counts: { ...counts, total_water_drops: 10000 },
      warehouseFull: true,
    }), "water_10000")).not.toContain("hud-lock.webp");

    const claimed = detail(renderMap({ selectedId: "tutorial_1" }));
    expect(claimed).not.toContain("Получено");
    expect(claimed).toContain("hud-check.webp");
    expect(claimed).not.toContain("Получить");
    expect(claimed).toContain("1 / 1");
  });

  it("shows how many achievements are completed when the safe is selected", () => {
    const html = renderMap({
      selectedId: "hub",
      claimed: ["tutorial_1", "tree_2"],
    });
    const panel = detail(html);
    expect(panel).toContain('data-achievement-detail="hub"');
    expect(panel).toContain("Сейф");
    expect(panel).toContain("Выполненные достижения");
    expect(panel).toContain("2 / 25");
    expect(panel).not.toContain("Получить");
    const hub = html.match(/<button[^>]*data-achievement-hub="true"[\s\S]*?<\/button>/);
    expect(hub).toBeTruthy();
    expect(hub![0]).toContain("ach-map-ring");
    expect(hub![0]).toContain("ach-map-hub--progress");

    const finished = renderMap({
      selectedId: "hub",
      claimed: ACHIEVEMENTS.map((item) => item.id),
    });
    expect(detail(finished)).toContain("25 / 25");
    expect(finished).toContain("ach-map-hub--done");
  });
});
