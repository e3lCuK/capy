import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readSource } from "@/test/readSource";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EconomyV2ExcessState } from "@/lib/api";
import MetelkaActionCard, {
  CareActionsRow,
  resolveMetelkaPresetSeconds,
  shouldShowMetelkaCard,
} from "./MetelkaActionCard";
import ExcessCleaningTimer from "./ExcessCleaningTimer";
import {
  computeExcessCleaningRemainingSeconds,
  isExcessCleaningMode,
} from "@/lib/excessCleaningCountdown";

const here = dirname(fileURLToPath(import.meta.url));

function careTrio() {
  return (
    <>
      <button type="button" className="action-btn-bank" aria-label="Вода">
        Вода
      </button>
      <button type="button" className="action-btn-bank" aria-label="Свет">
        Свет
      </button>
      <button type="button" className="action-btn-bank" aria-label="Удобрение">
        Удобрение
      </button>
    </>
  );
}

function GameSessionActionsParent({
  v2Excess,
}: {
  v2Excess: EconomyV2ExcessState;
}) {
  return (
    <div className="session-actions-wrap" data-game-ui="session-actions">
      <div className="session-actions">
        <CareActionsRow excess={v2Excess}>{careTrio()}</CareActionsRow>
      </div>
    </div>
  );
}

function visibleText(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

const inactiveNone: EconomyV2ExcessState = {
  excessSeconds: 0,
  excessCycle: 0,
  excessAvailable: false,
  excessPresetSeconds: 5,
  excessRate: 0.015,
  session: {
    active: false,
    startedAt: null,
    sourceSeconds: null,
    presetSeconds: null,
    rate: null,
  },
};

const availableInactive: EconomyV2ExcessState = {
  ...inactiveNone,
  excessSeconds: 5,
  excessCycle: 5 / 60,
  excessAvailable: true,
};

const NOW = 1_700_000_000_000;

const sessionActive: EconomyV2ExcessState = {
  ...availableInactive,
  session: {
    active: true,
    startedAt: NOW,
    sourceSeconds: 5,
    presetSeconds: 5,
    rate: 0.0149,
  },
};

const sessionActiveNoAvail: EconomyV2ExcessState = {
  ...inactiveNone,
  excessSeconds: 0,
  excessAvailable: false,
  session: {
    active: true,
    startedAt: NOW,
    sourceSeconds: 5,
    presetSeconds: 5,
    rate: 0.0149,
  },
};

function withPreset(
  preset: number,
  excessSeconds = availableInactive.excessSeconds,
): EconomyV2ExcessState {
  return {
    ...availableInactive,
    excessSeconds,
    excessCycle: excessSeconds / 60,
    excessPresetSeconds: preset,
  };
}

describe("CareActionsRow — Metelka / cleaning / care", () => {
  it("1. inactive + no excess → care trio, no Metelka, no cleaning timer slot", () => {
    expect(shouldShowMetelkaCard(inactiveNone)).toBe(false);
    expect(isExcessCleaningMode(inactiveNone)).toBe(false);
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={inactiveNone} />,
    );
    expect(html).toContain('aria-label="Вода"');
    expect(html).not.toContain('data-game-metelka="true"');
    expect(html).toContain('data-care-actions-mode="care"');
  });

  it("after acknowledge with remaining excess → Metelka again, no result card", () => {
    const afterAckWithExcess: EconomyV2ExcessState = {
      ...availableInactive,
      excessSeconds: 3,
      excessAvailable: true,
      result: {
        available: false,
        finishedAt: null,
        reason: null,
        clearedCount: null,
        webCount: null,
        skill: null,
        sourceSeconds: null,
        presetSeconds: null,
        rate: null,
        xp: { max: null, raw: null, awarded: null, applied: false },
        income: {
          available: false,
          reason: "zero",
          capital: null,
          excessElapsedMs: null,
          annualRate: null,
          gross: null,
          paymentFactor: null,
          paid: null,
          applied: false,
        },
      },
    };
    expect(shouldShowMetelkaCard(afterAckWithExcess)).toBe(true);
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={afterAckWithExcess} />,
    );
    expect(html).toContain('data-care-actions-mode="care"');
    expect(html).toContain('aria-label="Вода"');
    expect(html).not.toContain("Уборка завершена");
    const yard = renderToStaticMarkup(
      <CareActionsRow excess={afterAckWithExcess} dvorishcheMode>
        {careTrio()}
      </CareActionsRow>,
    );
    expect(yard).toContain('data-care-actions-mode="metelka"');
    expect(yard).toContain('data-game-metelka="true"');
  });

  it("after acknowledge with zero excess → care activities restored", () => {
    const afterAckEmpty: EconomyV2ExcessState = {
      ...inactiveNone,
      excessSeconds: 0,
      excessAvailable: false,
      result: {
        available: false,
        finishedAt: null,
        reason: null,
        clearedCount: null,
        webCount: null,
        skill: null,
        sourceSeconds: null,
        presetSeconds: null,
        rate: null,
        xp: { max: null, raw: null, awarded: null, applied: false },
        income: {
          available: false,
          reason: "zero",
          capital: null,
          excessElapsedMs: null,
          annualRate: null,
          gross: null,
          paymentFactor: null,
          paid: null,
          applied: false,
        },
      },
    };
    expect(shouldShowMetelkaCard(afterAckEmpty)).toBe(false);
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={afterAckEmpty} />,
    );
    expect(html).toContain('data-care-actions-mode="care"');
    expect(html).toContain('aria-label="Вода"');
    expect(html).not.toContain("Уборка завершена");
    expect(html).not.toContain('data-game-metelka="true"');
  });

  it("legacy result.available shows result card with Continue", () => {
    const pendingResult: EconomyV2ExcessState = {
      ...availableInactive,
      session: { ...inactiveNone.session!, active: false },
      result: {
        available: true,
        sessionVersion: 1,
        finishedAt: NOW,
        reason: "all_webs_cleared",
        clearedCount: 12,
        webCount: 12,
        skill: 1,
        sourceSeconds: 12,
        presetSeconds: 5,
        rate: 0.014,
        xp: { max: 6, raw: 6, awarded: 6, applied: true },
        income: {
          available: true,
          reason: "ok",
          capital: 100_000,
          excessElapsedMs: 3_600_000,
          annualRate: 0.014,
          gross: 10,
          paymentFactor: 1,
          paid: 10,
          applied: false,
        },
      },
    };
    const html = renderToStaticMarkup(
      <CareActionsRow excess={pendingResult}>{careTrio()}</CareActionsRow>,
    );
    expect(html).toContain("Уборка завершена");
    expect(html).toContain("Продолжить");
    expect(html).toContain('data-care-actions-mode="result"');
  });

  it("version=2 result.available does not show result card", () => {
    const pendingV2: EconomyV2ExcessState = {
      ...availableInactive,
      excessAvailable: false,
      session: { ...inactiveNone.session!, active: false, version: 2 },
      result: {
        available: true,
        sessionVersion: 2,
        finishedAt: NOW,
        reason: "time_expired",
        clearedCount: 6,
        webCount: 12,
        skill: 0.5,
        sourceSeconds: 10,
        presetSeconds: 5,
        rate: 0.014,
        xp: { max: 6, raw: 3, awarded: 3, applied: true },
        income: {
          available: true,
          reason: "ok",
          capital: 100_000,
          excessElapsedMs: 3_600_000,
          annualRate: 0.014,
          gross: 10,
          paymentFactor: 0.5,
          paid: 15,
          applied: true,
        },
      },
    };
    const html = renderToStaticMarkup(
      <CareActionsRow excess={pendingV2}>{careTrio()}</CareActionsRow>,
    );
    expect(html).not.toContain("Уборка завершена");
    expect(html).not.toContain("Продолжить");
    expect(html).not.toContain('data-care-actions-mode="result"');
  });

  it("2. excessAvailable in Care view → trio stays; Metelka only in the yard", () => {
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={availableInactive} />,
    );
    expect(html).not.toContain('data-game-metelka="true"');
    expect(html).toContain('data-care-actions-mode="care"');
    expect(html).toContain('aria-label="Вода"');
    const yard = renderToStaticMarkup(
      <CareActionsRow excess={availableInactive} dvorishcheMode>
        {careTrio()}
      </CareActionsRow>,
    );
    expect(yard).toContain('data-game-metelka="true"');
    expect(yard).toContain('data-care-actions-mode="metelka"');
    expect(yard).not.toContain('aria-label="Вода"');
  });

  it("warehouse: fertilizer children, no Metelka, centered like Metelka", () => {
    const html = renderToStaticMarkup(
      <CareActionsRow excess={availableInactive} warehouseMode>
        <button type="button" aria-label="Удобрение">
          Удобрение
        </button>
      </CareActionsRow>,
    );
    expect(html).toContain('data-care-actions-mode="warehouse"');
    expect(html).toContain("action-buttons-row--metelka");
    expect(html).not.toContain('data-game-metelka="true"');
    expect(html).toContain('aria-label="Удобрение"');
    expect(html).not.toContain('aria-label="Вода"');
  });

  it("factory: water children, no Metelka, centered like Metelka", () => {
    const html = renderToStaticMarkup(
      <CareActionsRow excess={availableInactive} factoryMode>
        <button type="button" aria-label="Вода">
          Вода
        </button>
      </CareActionsRow>,
    );
    expect(html).toContain('data-care-actions-mode="factory"');
    expect(html).toContain("action-buttons-row--metelka");
    expect(html).not.toContain('data-game-metelka="true"');
    expect(html).toContain('aria-label="Вода"');
    expect(html).not.toContain('aria-label="Удобрение"');
  });

  it("careBlocksMetelka: excess available but Care awaiting «Уход» → trio, not Metelka", () => {
    const html = renderToStaticMarkup(
      <CareActionsRow excess={availableInactive} careBlocksMetelka>
        {careTrio()}
      </CareActionsRow>,
    );
    expect(html).not.toContain('data-game-metelka="true"');
    expect(html).toContain('data-care-actions-mode="care"');
    expect(html).toContain('aria-label="Вода"');
  });

  it("cleaning: Care trio unmounted; Metelka button stays without pulse", () => {
    const page = readSource(join(here, "../../pages/GamePage.tsx"));
    const cssSrc = readSource(join(here, "../../bank.css"));
    expect(page).toContain("!excessCleaning");
    expect(page).toContain("Metelka cleaning: Care trio unmounted (Metelka only).");
    expect(cssSrc).toMatch(
      /\.action-buttons-row--cleaning[\s\S]*?\.metelka-action-btn\s*\{[\s\S]*?animation:\s*none/,
    );
  });

  it("3–4. active session → one Metelka button, no Care trio", () => {
    expect(shouldShowMetelkaCard(sessionActive)).toBe(false);
    expect(isExcessCleaningMode(sessionActive)).toBe(true);
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={sessionActive} />,
    );
    expect(html).toContain('data-game-metelka="true"');
    expect(html).toContain('data-care-actions-mode="cleaning"');
    expect(html).toContain("disabled");
    expect(html).toContain('data-metelka-filled="false"');
    expect(html).not.toContain('data-metelka-seconds-label="true"');
    expect(html).not.toContain('aria-label="Вода"');
    expect(html).not.toContain('aria-label="Свет"');
    expect(html).not.toContain('aria-label="Удобрение"');
  });

  it("cleaning mode: left actions column is out of hit-testing", () => {
    const css = readSource(join(here, "../../bank.css"));
    const page = readSource(join(here, "../../pages/GamePage.tsx"));
    expect(css).toMatch(
      /\.session-actions-wrap--cleaning[\s\S]*?pointer-events:\s*none/,
    );
    expect(css).toMatch(
      /\.action-buttons-row--cleaning\s*\{[\s\S]*?pointer-events:\s*none/,
    );
    expect(page).toContain("session-actions-wrap--cleaning");
    expect(page).toContain("excessCleaning ? \" session-actions-wrap--cleaning\"");
  });

  it("cobweb layer stacks above session-actions-wrap during cleaning", () => {
    const css = readSource(join(here, "../../bank.css"));
    const wrapZ = css.match(
      /\.session-actions-wrap\s*\{[^}]*z-index:\s*(\d+)/,
    );
    const webZ = css.match(
      /\.excess-cleaning-web-layer\s*\{[^}]*z-index:\s*(\d+)/,
    );
    expect(wrapZ?.[1]).toBe("15");
    expect(Number(webZ?.[1])).toBeGreaterThan(15);
  });

  it("active + excessAvailable=false → still cleaning, one Metelka button", () => {
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={sessionActiveNoAvail} />,
    );
    expect(html).toContain('data-care-actions-mode="cleaning"');
    expect(html).toContain('data-game-metelka="true"');
    expect(html).not.toContain('aria-label="Удобрение"');
  });

  it("after reset → care returns", () => {
    const html = renderToStaticMarkup(
      <GameSessionActionsParent v2Excess={inactiveNone} />,
    );
    expect(html).toContain('aria-label="Вода"');
  });

  it("never both Metelka card and interactive care mode", () => {
    for (const excess of [
      inactiveNone,
      availableInactive,
      sessionActive,
      sessionActiveNoAvail,
    ]) {
      const html = renderToStaticMarkup(
        <GameSessionActionsParent v2Excess={excess} />,
      );
      const hasMetelka = html.includes('data-game-metelka="true"');
      const hasInteractiveCare =
        html.includes('data-care-actions-mode="care"') &&
        html.includes('aria-label="Вода"');
      expect(hasMetelka && hasInteractiveCare).toBe(false);
    }
  });

  it("after Metelka game, yard row is «Уход» shovel not the care trio", () => {
    const html = renderToStaticMarkup(
      <CareActionsRow
        dvorishcheMode
        metelkaShovelPending
        onMetelkaShovelClick={() => {}}
      >
        {careTrio()}
      </CareActionsRow>,
    );
    expect(html).toContain('data-care-actions-mode="metelka-shovel"');
    expect(html).toContain('data-care-shovel="true"');
    expect(html).toContain('data-care-activity="metelka"');
    expect(html).toContain('aria-label="Уход"');
    expect(html).not.toContain('aria-label="Вода"');
  });

  it("GamePage start wiring + cleaning timer mount", () => {
    const page = readSource(join(here, "../../pages/GamePage.tsx"));
    expect(page).toContain("CareActionsRow");
    expect(page).toContain("handleStartMetelka");
    expect(page).toContain("metelkaShovelPending");
    expect(page).toContain("confirmMetelkaShovel");
    expect(page).toContain("startEconomyV2ExcessSession");
    expect(page).toContain("ExcessCleaningTimer");
    expect(page).toContain("hideEnergyTimer={excessCleaning}");
    expect(page).toContain("frozen={flaskFrozen}");
    expect(page).toContain("setSkyHudClosed(false)");
    expect(page).toContain("excess_session_already_active");
    expect(page).toContain("excess_not_available");
  });
});

describe("ExcessCleaningTimer display", () => {
  const timerSrc = readSource(join(here, "ExcessCleaningTimer.tsx"));
  const layerSrc = readSource(join(here, "RootEnergyLayer.tsx"));

  it("1. inactive session → no timer markup", () => {
    const html = renderToStaticMarkup(
      <ExcessCleaningTimer
        session={{
          active: false,
          startedAt: null,
          sourceSeconds: null,
          presetSeconds: null,
          rate: null,
        }}
      />,
    );
    expect(html).toBe("");
  });

  it("2 / 5 / 7. active → timer from startedAt + preset (F5 mid)", () => {
    const startedAt = 1_700_000_000_000;
    const now = startedAt + 6_000;
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);

    const session = {
      active: true as const,
      startedAt,
      sourceSeconds: 10,
      presetSeconds: 10,
      rate: 0.01,
    };
    expect(computeExcessCleaningRemainingSeconds(session)).toBe(4);

    const html = renderToStaticMarkup(<ExcessCleaningTimer session={session} />);
    expect(html).toContain('data-excess-cleaning-timer="true"');
    expect(html).not.toContain("juice-activity-close");
    expect(html).toContain('data-excess-cleaning-remaining="4"');
    expect(html).toContain('aria-label="До завершения уборки: 4 секунд"');
    expect(html).toContain('data-excess-cleaning-flask="true"');
    expect(html).toContain('data-excess-cleaning-bar="0.40"');
    expect(html).toContain("width:40%");
    nowSpy.mockRestore();
  });

  it("8–10. at zero stays 0; no auto-reset wiring in timer", () => {
    const session = {
      active: true as const,
      startedAt: Date.now() - 60_000,
      sourceSeconds: 5,
      presetSeconds: 5,
      rate: 0.01,
    };
    expect(computeExcessCleaningRemainingSeconds(session)).toBe(0);
    const html = renderToStaticMarkup(<ExcessCleaningTimer session={session} />);
    expect(html).toContain('data-excess-cleaning-remaining="0"');
    expect(html).toContain("excess-cleaning-timer-capsule--zero");
    expect(timerSrc).not.toContain("resetSession");
    expect(timerSrc).not.toContain("fetch(");
    expect(timerSrc).not.toContain("api.");
  });

  it("11. RootEnergyLayer can hide energy timer", () => {
    expect(layerSrc).toContain("hideEnergyTimer");
    expect(layerSrc).toContain('kind: "hidden"');
  });

  it("12–13. start error / already_active handled in GamePage", () => {
    const page = readSource(join(here, "../../pages/GamePage.tsx"));
    const startFn = page.slice(
      page.indexOf("async function handleStartMetelka"),
      page.indexOf("async function handleStartV2Care"),
    );
    expect(startFn).toContain("startTutorialDvorishcheMetelka");
    expect(startFn).toContain("spendTutorialYardAttempt");
    expect(startFn).toContain("startEconomyV2ExcessSession");
    expect(startFn).toContain("excess_not_available");
    expect(startFn).toContain("excess_session_already_active");
    expect(startFn).toContain("api.getState()");
    expect(startFn).toContain("normalizeV2Excess");
  });

  it("closes the yard with the shared activity control", () => {
    const page = readSource(join(here, "../../pages/GamePage.tsx"));
    const closeFn = page.slice(
      page.indexOf("async function handleCloseMetelka"),
      page.indexOf("function revealTutorialFarmCompleteSpeech"),
    );
    expect(closeFn).toContain("requestFinish");
    expect(closeFn).not.toContain("cancelTutorialDvorishcheMetelka");
    expect(closeFn).not.toContain("reopenTutorialYardRocket");
    expect(page).toContain("revealTutorialFarmCompleteSpeech()");
    expect(timerSrc).not.toContain("juice-activity-close");
    expect(timerSrc).not.toContain("cancelTutorialDvorishcheMetelka");
    expect(page).toContain('className="juice-activity-close metelka-play-close"');
    expect(page).toContain('aria-label="Закрыть"');
    expect(page.match(/data-excess-cleaning-close/g)).toHaveLength(1);
    const closeAt = page.indexOf('data-excess-cleaning-close="true"');
    const hudAt = page.indexOf('data-field-hud="true"');
    const worldAt = page.indexOf('data-field-world-scale="true"');
    expect(worldAt).toBeGreaterThan(-1);
    expect(closeAt).toBeGreaterThan(hudAt);
    expect(hudAt).toBeGreaterThan(worldAt);
    const css = readSource(join(here, "../../bank.css"));
    expect(css).toContain(".game-area.game-area--metelka-play .metelka-play-close");
    expect(css).toContain("z-index: 261");
    const closeRule = css.slice(
      css.indexOf(".game-area.game-area--metelka-play .metelka-play-close"),
      css.indexOf(".metelka-result-overlay"),
    );
    expect(css).toContain("--metelka-close-inset: 2px");
    expect(css).toContain("--metelka-close-glyph-slack: calc(18px * 3 / 64)");
    expect(closeRule).toContain("top: var(--metelka-close-inset)");
    expect(closeRule).toContain(
      "right: calc(var(--metelka-close-inset) - var(--metelka-close-glyph-slack))",
    );
    expect(closeRule).toContain("width: 44px");
    expect(closeRule).toContain("transform: none");
    expect(closeRule).not.toContain("top: 2px");
    expect(closeRule).not.toContain("top: env(safe-area-inset-top, 0px)");
    expect(closeRule).not.toContain("16px + max(8px");
    const finishApply = page.slice(
      page.indexOf("const applyFinishSuccess"),
      page.indexOf("try {", page.indexOf("const applyFinishSuccess")),
    );
    expect(finishApply).toContain("revealTutorialFarmCompleteSpeech()");
    expect(finishApply).not.toContain("setMetelkaResultDismissed(true)");
    expect(finishApply).not.toContain("metelkaPlayerCloseRef");
    expect(css).toContain("width: 44px;\n  height: 44px;");
    expect(css).toContain('url("./assets/farm-capital-close.webp")');
    const yardClose = page.slice(
      page.indexOf("<DvorishcheWindow"),
      page.indexOf("excess={game.v2Excess}"),
    );
    expect(yardClose).toContain("if (excessCleaning)");
    expect(yardClose).toContain("handleCloseMetelka");
  });

  it("14. animation frame cleared on unmount", () => {
    expect(timerSrc).toContain("requestAnimationFrame");
    expect(timerSrc).toContain("cancelAnimationFrame");
    expect(timerSrc).toMatch(/return \(\) => \{\s*window\.cancelAnimationFrame/);
  });

  it("15. visible label has no сек / уборка words", () => {
    const session = {
      active: true as const,
      startedAt: Date.now(),
      sourceSeconds: 5,
      presetSeconds: 5,
      rate: 0.01,
    };
    const html = renderToStaticMarkup(<ExcessCleaningTimer session={session} />);
    const text = visibleText(html);
    expect(text).not.toMatch(/сек/);
    expect(text).not.toContain("уборка");
    expect(html).toContain("excess-cleaning-timer-bar");
  });
});

describe("MetelkaActionCard visual — button fill + Brush", () => {
  const cardSrc = readSource(join(here, "MetelkaActionCard.tsx"));
  const css = readSource(join(here, "../../bank.css"));

  it("empty until column collect when filled=false", () => {
    const html = renderToStaticMarkup(
      <MetelkaActionCard excess={availableInactive} filled={false} />,
    );
    expect(html).toContain('data-metelka-filled="false"');
    expect(html).toContain("height:0%");
    expect(html).not.toContain('data-metelka-seconds-label="true"');
  });

  it("shows 1…4s from reserve without unlocking start fill of T=5", () => {
    const html = renderToStaticMarkup(
      <MetelkaActionCard
        excess={availableInactive}
        reserveSeconds={1}
        forceVisible
      />,
    );
    expect(html).toContain("1 с");
    expect(html).toContain('data-metelka-seconds="1"');
    expect(html).not.toContain('data-metelka-visual-preset="5"');
  });

  it("uses Brush; solid fill from economy excessPresetSeconds", () => {
    expect(cardSrc).toContain('import { Brush, Shovel } from "lucide-react"');
    expect(cardSrc).toContain('data-metelka-btn-fill="true"');
    expect(cardSrc).toContain("metelka-action-fill");
    expect(cardSrc).toContain("resolveMetelkaPresetSeconds");
    expect(cardSrc).toContain("metelkaFillProgress(presetSeconds)");
    expect(cardSrc).toContain("fillPercentCss");
    const html = renderToStaticMarkup(
      <MetelkaActionCard excess={availableInactive} />,
    );
    expect(html).toContain('data-metelka-icon="brush"');
    expect(html).toContain("metelka-action-fill");
    // availableInactive: excessPresetSeconds 5 → 5/25 = 20%
    expect(html).toContain("height:20%");
    expect(html).toContain('data-metelka-visual-preset="5"');
    expect(html).not.toContain("metelka-icon__fill-clip");
  });

  it("F5 first paint skips fill tween; live updates use activity-style height transition", () => {
    const html = renderToStaticMarkup(
      <MetelkaActionCard excess={availableInactive} reserveSeconds={5} forceVisible />,
    );
    expect(html).toContain('data-metelka-fill-animate="false"');
    expect(html).not.toContain("metelka-action-fill--animate");
    expect(cardSrc).toContain("metelka-action-fill--animate");
    expect(css).toContain("metelka-action-fill--animate");
    expect(css).toMatch(
      /\.metelka-action-fill--animate\s*\{[^}]*transition:\s*height 450ms ease-out/s,
    );
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*?\.metelka-action-fill--animate/,
    );
  });

  it("shows Metelka preset seconds (5–25), not the unlimited ledger", () => {
    const html = renderToStaticMarkup(
      <MetelkaActionCard excess={availableInactive} />,
    );
    expect(html).toContain('data-metelka-seconds-label="true"');
    expect(html).toContain("5 с");
    expect(html).toContain("v3-activity-reserve-seconds");
    expect(html).toContain("action-btn-content");

    const empty = renderToStaticMarkup(
      <MetelkaActionCard
        excess={{ ...inactiveNone, excessPresetSeconds: 0 }}
        forceVisible
      />,
    );
    expect(empty).not.toContain('data-metelka-seconds-label="true"');
    expect(empty).not.toContain("0 с");

    const ledger = renderToStaticMarkup(
      <MetelkaActionCard excess={withPreset(5, 2500)} />,
    );
    expect(ledger).toContain("5 с");
    expect(ledger).not.toContain("2500 с");

    const max = renderToStaticMarkup(
      <MetelkaActionCard excess={withPreset(25, 3690)} />,
    );
    expect(max).toContain("25 с");
    expect(max).not.toContain("3690 с");
  });

  it("active excess does not render Metelka card", () => {
    const html = renderToStaticMarkup(
      <MetelkaActionCard excess={sessionActive} />,
    );
    expect(html).toBe("");
  });

  it("fill follows excessPresetSeconds, not excessSeconds ledger", () => {
    // Large ledger with stale/small T still fills from T.
    const htmlLedger = renderToStaticMarkup(
      <MetelkaActionCard excess={withPreset(5, 2500)} />,
    );
    expect(htmlLedger).toContain("height:20%");
    expect(htmlLedger).toContain('data-metelka-visual-preset="5"');

    for (const [preset, pct, visual] of [
      [5, "20%", "5"],
      [6, "24%", "6"],
      [11, "44%", "11"],
      [20, "80%", "20"],
      [25, "95.5%", "25"],
    ] as const) {
      const html = renderToStaticMarkup(
        <MetelkaActionCard excess={withPreset(preset, 5)} />,
      );
      expect(html).toContain(`height:${pct}`);
      expect(html).toContain(`data-metelka-visual-preset="${visual}"`);
    }
  });

  it("resolveMetelkaPresetSeconds locks to frozen session while active", () => {
    const liveHighButFrozenLow: EconomyV2ExcessState = {
      ...withPreset(25, 3690),
      session: {
        active: true,
        startedAt: NOW,
        sourceSeconds: 3690,
        presetSeconds: 5,
        rate: 0.0149,
      },
    };
    expect(resolveMetelkaPresetSeconds(liveHighButFrozenLow)).toBe(5);
    expect(resolveMetelkaPresetSeconds(withPreset(25, 3690))).toBe(25);
  });

  it("rerender updates fill when excessPresetSeconds changes", () => {
    expect(cardSrc).not.toMatch(
      /data-metelka-btn-fill[\s\S]{0,80}key=\{/,
    );
    const first = renderToStaticMarkup(
      <MetelkaActionCard excess={withPreset(6, 60)} />,
    );
    expect(first).toContain("height:24%");
    expect(first).toContain('data-metelka-fill="0.240"');

    const second = renderToStaticMarkup(
      <MetelkaActionCard excess={withPreset(11, 200)} />,
    );
    expect(second).toContain("height:44%");
    expect(second).toContain('data-metelka-fill="0.440"');
    expect(second).not.toContain("height:24%");
  });

  it("css keeps cleaning slot + Metelka timer-contrast wash", () => {
    expect(css).toContain("excess-cleaning-timer");
    expect(css).toContain(".action-buttons-row--cleaning .metelka-action-btn");
    expect(css).toContain(".metelka-action-fill");
    expect(css).toMatch(/\.metelka-action-fill[\s\S]*?bottom:\s*0/);
    // Opaque --ac rim + light --ac-wash (not rim RGB).
    expect(css).toMatch(
      /\.metelka-action-fill[\s\S]*?background:\s*var\(--ac-wash/,
    );
    expect(css).toMatch(
      /\.metelka-icon\s*\{[\s\S]*?color:\s*inherit/,
    );
    expect(css).toMatch(
      /\.metelka-icon\s*\{[\s\S]*?drop-shadow\(0 1px 0 rgba\(255,\s*255,\s*255,\s*0\.55\)/,
    );
    expect(cardSrc).toContain("V3_METELKA_RIM");
    expect(cardSrc).toContain("V3_METELKA_WASH");
    expect(cardSrc).toContain("--ac-wash");
  });
});
