import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  energyWaitSecondsForCapital,
  formatEnergyWaitMinutes,
  VAULT_CAPITAL_CURVE_MARKS,
} from "./vaultCapitalCurve";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const vaultSrc = readFileSync(join(here, "../components/VaultWidget.tsx"), "utf8");

describe("vault capital energy-wait help", () => {
  it("T(K) landmarks: 0 → 60 мин, 10k → 12 мин, 100k → ~9 мин", () => {
    expect(energyWaitSecondsForCapital(0)).toBe(3600);
    expect(energyWaitSecondsForCapital(10_000)).toBe(720);
    expect(formatEnergyWaitMinutes(0)).toBe("60 мин");
    expect(formatEnergyWaitMinutes(10_000)).toBe("12 мин");
    expect(formatEnergyWaitMinutes(100_000)).toBe("9 мин");
    expect(VAULT_CAPITAL_CURVE_MARKS.map((m) => m.capital)).toEqual([
      0, 10_000, 100_000, 1_000_000,
    ]);
  });

  it("field guide is the help entry; the old vault modal is not mounted", () => {
    expect(vaultSrc).not.toContain("onHelpClick");
    expect(vaultSrc).not.toContain("vault-badge--help");
    expect(vaultSrc).not.toContain("canOpenHelp");
    expect(vaultSrc).not.toContain("vault-help-hit");
    expect(pageSrc).toContain('enterFieldMode("vault")');
    expect(pageSrc).toContain('data-field-guide-btn="true"');
    expect(pageSrc).not.toContain('data-field-vault-btn="true"');
    expect(pageSrc).not.toContain("<Vault size=");
    expect(pageSrc).toContain("FieldGuideModal");
    expect(pageSrc).toContain("setShowFieldGuide(true)");
    expect(pageSrc).toContain("flaskTab={resolveFlaskIncomeHelpTone");
    expect(pageSrc).not.toContain("VaultCapitalHelpModal");
  });
});
