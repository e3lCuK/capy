export interface FertilizerPreset {
  id: string;
  durationSec: number;
  /** Match-3 groups for Skill 100% at this duration. 14 at 25 s. */
  maxRows: number;
  /** Number of fertilizer granules spawned during the run. */
  totalDrops: number;
  spawnIntervalMs: number;
}

const MIN_DURATION_SEC = 5;
const MAX_DURATION_SEC = 25;
const GRANULES_PER_SEC = 2;

/** Skill bar: 14 groups at 25 s. Granule count stays on totalDrops. */
function maxRowsForDuration(durationSec: number): number {
  const t = Math.max(0, Math.floor(durationSec));
  return Math.max(1, Math.round((14 * t) / 25));
}

function buildFertilizerPreset(durationSec: number): FertilizerPreset {
  const safe = Math.max(1, Math.floor(durationSec));
  const totalDrops = safe * GRANULES_PER_SEC;
  return {
    id: `fertilizer-${safe}`,
    durationSec: safe,
    maxRows: maxRowsForDuration(safe),
    totalDrops,
    spawnIntervalMs: Math.round((safe * 1000) / totalDrops),
  };
}

/** Economy v2 fertilizer: 5–25 s inclusive, 2 granules/sec rising toward roots. */
export const FERTILIZER_PRESETS: readonly FertilizerPreset[] = Array.from(
  { length: MAX_DURATION_SEC - MIN_DURATION_SEC + 1 },
  (_, index) => buildFertilizerPreset(MIN_DURATION_SEC + index),
);

/** Default production preset (15 s) — used when no override is selected. */
export const FERTILIZER_DEFAULT_PRESET =
  FERTILIZER_PRESETS.find((p) => p.durationSec === 15) ?? FERTILIZER_PRESETS[10];

/** Build fertilizer preset for any positive whole-second duration (Economy v2). */
export function buildFertilizerPresetForDuration(durationSec: number): FertilizerPreset {
  return buildFertilizerPreset(durationSec);
}

export function buildFertilizerV1LegacyPreset(bonusSeconds: number): FertilizerPreset {
  const durationSec = 15 + bonusSeconds;
  const totalDrops = 35;
  return {
    id: "fertilizer-v1-legacy",
    durationSec,
    maxRows: maxRowsForDuration(15),
    totalDrops,
    spawnIntervalMs: (15 * 1000) / totalDrops,
  };
}
