import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EMPTY_SECONDS_CREDIT_BURST,
  pushSecondsCredit,
  secondsCreditAmount,
  settleSecondsCredit,
} from "@/lib/secondsCreditBurst";

describe("seconds credit burst", () => {
  it("adds each cell onto the chip that is already showing", () => {
    const first = pushSecondsCredit(EMPTY_SECONDS_CREDIT_BURST, 5);
    expect(secondsCreditAmount(first)).toBe(5);
    const settled = settleSecondsCredit(first, true, 5);
    const second = pushSecondsCredit(settled, 5);
    expect(secondsCreditAmount(second)).toBe(10);
    const third = pushSecondsCredit(settleSecondsCredit(second, true, 5), 3);
    expect(secondsCreditAmount(third)).toBe(13);
  });

  it("drops a failed cell out of the running total", () => {
    const clicked = pushSecondsCredit(
      pushSecondsCredit(EMPTY_SECONDS_CREDIT_BURST, 5),
      5,
    );
    const failed = settleSecondsCredit(clicked, false, 5);
    expect(secondsCreditAmount(failed)).toBe(5);
    expect(secondsCreditAmount(settleSecondsCredit(failed, false, 5))).toBe(
      null,
    );
  });

  it("object windows credit the tap immediately and keep one chip", () => {
    const root = resolve(__dirname, "../components/v2");
    for (const file of [
      "AppleTreeWindow.tsx",
      "FactoryWindow.tsx",
      "WarehouseWindow.tsx",
    ]) {
      const src = readFileSync(resolve(root, file), "utf8");
      expect(src).toMatch(/credit\.push\((seconds|collected)\)/);
      expect(src).toMatch(/credit\.settle\(true, (seconds|collected)\)/);
      expect(src).toMatch(/credit\.settle\(false, (seconds|collected)\)/);
      expect(src).not.toContain("setCellGain");
    }
    const flash = readFileSync(
      resolve(root, "SecondsCreditFlash.tsx"),
      "utf8",
    );
    expect(flash).toContain("burst-${burstKey}");
    expect(flash).not.toContain("key={n}");
  });
});
