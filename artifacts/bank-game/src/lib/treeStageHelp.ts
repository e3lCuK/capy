/**
 * Copy + ranges for the tree-stage help modal.
 * Stage bands follow accumulated mm (same thresholds as appleProduction).
 */

import { formatTreeGrowth, TREE_STAGE_NAMES } from "@/lib/engine";
import {
  resolveTreeStageFromGrowthMm,
  type V3TreeStage,
} from "@/lib/appleProduction";

/** Inclusive mm starts for stages I–V. */
export const TREE_STAGE_MM_STARTS = [0, 50, 200, 500, 850] as const;

export function treeStageRangeLabel(visualIndex: number): string {
  const i = Math.min(4, Math.max(0, Math.trunc(Number(visualIndex) || 0)));
  const from = TREE_STAGE_MM_STARTS[i];
  const next = TREE_STAGE_MM_STARTS[i + 1];
  if (next == null) return `от ${formatTreeGrowth(from)}`;
  if (from === 0) return `${formatTreeGrowth(0)} — ${formatTreeGrowth(next - 1)}`;
  return `${formatTreeGrowth(from)} — ${formatTreeGrowth(next - 1)}`;
}

export function mmUntilNextTreeStage(mm: number): {
  nextStage: V3TreeStage | null;
  remainingMm: number;
} {
  const n = Number.isFinite(mm) && mm > 0 ? mm : 0;
  const stage = resolveTreeStageFromGrowthMm(n);
  if (stage === 5) return { nextStage: null, remainingMm: 0 };
  const nextStart = TREE_STAGE_MM_STARTS[stage];
  return {
    nextStage: (stage + 1) as V3TreeStage,
    remainingMm: Math.max(0, nextStart - n),
  };
}

export function treeStageBandProgressPercent(mm: number): number {
  const n = Number.isFinite(mm) && mm > 0 ? mm : 0;
  const stage = resolveTreeStageFromGrowthMm(n);
  if (stage === 5) return 100;
  const start = TREE_STAGE_MM_STARTS[stage - 1];
  const next = TREE_STAGE_MM_STARTS[stage];
  if (next == null) return 100;
  const span = next - start;
  if (!(span > 0)) return 0;
  return Math.min(100, Math.max(0, ((n - start) / span) * 100));
}

export function describeCurrentTreeGrowth(mm: number): {
  stage: V3TreeStage;
  stageName: string;
  headline: string;
  nextLine: string;
  progressPct: number;
} {
  const n = Number.isFinite(mm) && mm > 0 ? Math.trunc(mm) : 0;
  const stage = resolveTreeStageFromGrowthMm(n);
  const stageName = TREE_STAGE_NAMES[stage - 1] ?? "I";
  const { nextStage, remainingMm } = mmUntilNextTreeStage(n);
  const nextName =
    nextStage != null ? (TREE_STAGE_NAMES[nextStage - 1] ?? "") : "";
  return {
    stage,
    stageName,
    headline: `Сейчас стадия ${stageName} · ${formatTreeGrowth(n)}`,
    nextLine:
      nextStage == null
        ? "Яблоня на максимальной стадии."
        : `До стадии ${nextName} ещё ${formatTreeGrowth(remainingMm)}`,
    progressPct: treeStageBandProgressPercent(n),
  };
}
