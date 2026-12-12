/**
 * Last change of an object's full cycle length, under the energy timer.
 * The number is the stored ΔT. It does not tick with the timer.
 */

export function formatCycleDurationDelta(
  seconds: number | null | undefined,
): string | null {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  const rounded = Math.trunc(seconds);
  if (rounded === 0) return null;
  const sign = rounded < 0 ? "\u2212" : "+";
  const abs = Math.abs(rounded);
  const minutes = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${sign}${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function CycleDurationDeltaCaption({
  seconds,
}: {
  seconds?: number | null;
}) {
  const label = formatCycleDurationDelta(seconds);
  if (label == null) return null;
  const shorter = (seconds ?? 0) < 0;
  return (
    <p
      className={`cycle-duration-delta cycle-duration-delta--${
        shorter ? "shorter" : "longer"
      }`}
      data-cycle-duration-delta={shorter ? "shorter" : "longer"}
    >
      {label}
    </p>
  );
}
