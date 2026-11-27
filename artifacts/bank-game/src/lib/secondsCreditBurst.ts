/**
 * Running "+N seconds" chip for consecutive energy-cell taps.
 * A new tap adds to the total already on screen. The chip stays up while a
 * collect is in flight and for a short hold after the last one settles.
 */

export const SECONDS_CREDIT_HOLD_MS = 1200;

export type SecondsCreditBurst = {
  total: number;
  inFlight: number;
};

export const EMPTY_SECONDS_CREDIT_BURST: SecondsCreditBurst = {
  total: 0,
  inFlight: 0,
};

function wholeSeconds(seconds: number): number {
  return Math.max(0, Math.floor(Number(seconds) || 0));
}

export function pushSecondsCredit(
  burst: SecondsCreditBurst,
  seconds: number,
): SecondsCreditBurst {
  const n = wholeSeconds(seconds);
  if (n <= 0) return burst;
  return { total: burst.total + n, inFlight: burst.inFlight + 1 };
}

export function settleSecondsCredit(
  burst: SecondsCreditBurst,
  ok: boolean,
  seconds: number,
): SecondsCreditBurst {
  const n = wholeSeconds(seconds);
  const total = ok ? burst.total : Math.max(0, burst.total - n);
  return { total, inFlight: Math.max(0, burst.inFlight - 1) };
}

export function secondsCreditAmount(burst: SecondsCreditBurst): number | null {
  return burst.total > 0 ? burst.total : null;
}
