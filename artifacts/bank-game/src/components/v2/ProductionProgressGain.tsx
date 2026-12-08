/**
 * Last action's production-progress award, shown beside the current readout.
 * `fractionOfOne` is the awarded share of one cycle (0.8 → +80%, 1.5 → +150%).
 * A finished cycle is included in that share, so the label is not the
 * difference of the two numbers on screen.
 */
export function formatProductionProgressGain(fractionOfOne: number): string {
  const n = Number(fractionOfOne);
  if (!Number.isFinite(n) || n <= 0) return "";
  const pct = Math.round(n * 100);
  return `+${Math.max(1, pct)}%`;
}

/**
 * Awarded share of one cycle from the action's own before, after, and whole
 * resources. Matches the warehouse gear recovery: a wrap from 87 to 7 with
 * one completed cycle is +20%, not the displayed 7 − 87.
 */
export function recoverProductionProgressFraction(input: {
  before: unknown;
  after: unknown;
  whole: unknown;
}): number {
  const before = Number(input.before);
  const after = Number(input.after);
  const whole = Math.max(0, Math.floor(Number(input.whole) || 0));
  if (!Number.isFinite(before) || !Number.isFinite(after)) return 0;
  const points = whole * 100 + after - before;
  if (!(points > 1e-6)) return 0;
  return points / 100;
}

export default function ProductionProgressGain({
  fraction = 0,
}: {
  fraction?: number;
}) {
  const label = formatProductionProgressGain(fraction);
  if (!label) return null;
  return (
    <span
      className="production-progress-gain"
      data-production-progress-gain="true"
    >
      {label}
    </span>
  );
}
