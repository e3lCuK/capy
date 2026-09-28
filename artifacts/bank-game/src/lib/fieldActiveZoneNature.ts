/**
 * Sparse decorative nature inside the buildable active island.
 * Outer forest, buildings, paths, and clipping stay unchanged.
 */

import type { FieldGroveSeat } from "@/lib/fieldGroveTrees";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import {
  cellOverlapsLandmarkSprite,
  LANDMARK_TREE_CANOPY_PX,
} from "@/lib/fieldLandmarkSprites";
import type { FieldLogSeat } from "@/lib/fieldLogs";
import { natureValueNoise } from "@/lib/fieldNatureDensity";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import type { FieldRockSeat } from "@/lib/fieldRocks";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import type { FieldStumpSeat } from "@/lib/fieldStumps";
import {
  ACTIVE_ZONE_RADIUS,
  forEachWorldCell,
  isCellActive,
} from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

export const ACTIVE_ZONE_NATURE_CONFIG = {
  seed: 20260930,
  smallTreeDensity: 0.022,
  smallRockDensity: 0.012,
  logDensity: 0.009,
  stumpDensity: 0.009,
  maxSmallTrees: 12,
  maxSmallRocks: 12,
  maxLogs: 4,
  maxStumps: 4,
  maxTotal: 20,
  buildingClearance: 3,
  roadClearance: 2,
  stubClearance: 3,
  lanternClearance: 2,
  treeGap: 8,
  rockGap: 6,
  logGap: 10,
  stumpGap: 10,
  betweenKinds: 4,
  interiorInset: 2,
  regionScale: 8,
  regionKeep: 0.8,
  noiseKeep: 0.82,
  scatterKeep: 1,
  localDensityRadius: 4,
  localDensityMax: 1,
  pairChance: 0.35,
  nearBorderKeep: 0.4,
} as const;

export type ActiveZoneNatureExisting = {
  grove?: readonly { cellX: number; cellY: number }[];
  rocks?: readonly { cellX: number; cellY: number }[];
  logs?: readonly { cellX: number; cellY: number }[];
  stumps?: readonly { cellX: number; cellY: number }[];
};

export type ActiveZoneNatureRejects = {
  notInterior: number;
  occupied: number;
  building: number;
  road: number;
  stub: number;
  lantern: number;
  landmark: number;
  existingNature: number;
  region: number;
  noise: number;
  nearBorder: number;
  density: number;
  scatter: number;
};

export type ActiveZoneNatureResult = {
  trees: FieldGroveSeat[];
  rocks: FieldRockSeat[];
  logs: FieldLogSeat[];
  stumps: FieldStumpSeat[];
  candidates: number;
  candidateSpan: { minX: number; maxX: number; minY: number; maxY: number };
  rejected: ActiveZoneNatureRejects;
};

type Kind = "tree" | "rock" | "log" | "stump";

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j]!;
    out[j] = tmp!;
  }
  return out;
}

function sortByPaint<T extends { cellX: number; cellY: number }>(seats: T[]): T[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

function nearest(
  seat: { cellX: number; cellY: number },
  others: readonly { cellX: number; cellY: number }[],
): number {
  if (others.length === 0) return Infinity;
  let best = Infinity;
  for (const other of others) {
    const dist = chebyshev(seat, other);
    if (dist < best) best = dist;
  }
  return best;
}

function countWithin(
  seat: { cellX: number; cellY: number },
  others: readonly { cellX: number; cellY: number }[],
  radius: number,
): number {
  let n = 0;
  for (const other of others) {
    if (chebyshev(seat, other) <= radius) n += 1;
  }
  return n;
}

/** Steps inside the octagon before hitting an inactive cell. Rim = 0. */
export function activeZoneDepth(cellX: number, cellY: number): number {
  if (!isCellActive(cellX, cellY)) return 0;
  for (let r = 1; r <= ACTIVE_ZONE_RADIUS + 1; r += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (!isCellActive(cellX + dx, cellY + dy)) return r - 1;
      }
    }
  }
  return ACTIVE_ZONE_RADIUS;
}

/** Stay off the octagon rim so small debris does not form an inner frame. */
export function isActiveInteriorCell(cellX: number, cellY: number): boolean {
  return activeZoneDepth(cellX, cellY) >= ACTIVE_ZONE_NATURE_CONFIG.interiorInset;
}

export function generateActiveZoneNature(
  existing: ActiveZoneNatureExisting = {},
): ActiveZoneNatureResult {
  const cfg = ACTIVE_ZONE_NATURE_CONFIG;
  const rejected: ActiveZoneNatureRejects = {
    notInterior: 0,
    occupied: 0,
    building: 0,
    road: 0,
    stub: 0,
    lantern: 0,
    landmark: 0,
    existingNature: 0,
    region: 0,
    noise: 0,
    nearBorder: 0,
    density: 0,
    scatter: 0,
  };

  const occupied = collectBlockedCells(fieldPathObstacles(), 0);
  const path = generateFieldPathNetwork().cells;
  for (const cell of path) occupied.add(cellKey(cell.cellX, cell.cellY));
  const pads = fieldPathObstacles().flatMap((object) =>
    blockedCellsForSeat(object, 0),
  );
  const prior = [
    ...(existing.grove ?? []),
    ...(existing.rocks ?? []),
    ...(existing.logs ?? []),
    ...(existing.stumps ?? []),
  ];

  const candidates: { cellX: number; cellY: number }[] = [];
  forEachWorldCell((cellX, cellY) => {
    const seat = { cellX, cellY };
    if (!isCellActive(cellX, cellY)) return;
    const depth = activeZoneDepth(cellX, cellY);
    if (depth < cfg.interiorInset) {
      rejected.notInterior += 1;
      return;
    }
    if (occupied.has(cellKey(cellX, cellY))) {
      rejected.occupied += 1;
      return;
    }
    if (nearest(seat, pads) < cfg.buildingClearance) {
      rejected.building += 1;
      return;
    }
    if (nearest(seat, path) < cfg.roadClearance) {
      rejected.road += 1;
      return;
    }
    if (nearest(seat, FIELD_STUB_SEATS) < cfg.stubClearance) {
      rejected.stub += 1;
      return;
    }
    if (nearest(seat, FIELD_LANTERN_SEATS) < cfg.lanternClearance) {
      rejected.lantern += 1;
      return;
    }
    if (
      cellOverlapsLandmarkSprite(cellX, cellY, {
        canopyPx: LANDMARK_TREE_CANOPY_PX,
      })
    ) {
      rejected.landmark += 1;
      return;
    }
    if (nearest(seat, prior) < cfg.betweenKinds) {
      rejected.existingNature += 1;
      return;
    }
    if (natureValueNoise(cellX, cellY, cfg.seed + 19, cfg.regionScale) > cfg.regionKeep) {
      rejected.region += 1;
      return;
    }
    if (natureValueNoise(cellX, cellY, cfg.seed, 7.5) > cfg.noiseKeep) {
      rejected.noise += 1;
      return;
    }
    if (
      depth === cfg.interiorInset &&
      natureValueNoise(cellX, cellY, cfg.seed + 41, 6) > cfg.nearBorderKeep
    ) {
      rejected.nearBorder += 1;
      return;
    }
    candidates.push(seat);
  });

  const rand = createSeededRng(cfg.seed);
  const remaining: Record<Kind, number> = {
    tree: cfg.maxSmallTrees,
    rock: cfg.maxSmallRocks,
    log: cfg.maxLogs,
    stump: cfg.maxStumps,
  };
  const weights: Record<Kind, number> = {
    tree: cfg.smallTreeDensity,
    rock: cfg.smallRockDensity,
    log: cfg.logDensity,
    stump: cfg.stumpDensity,
  };
  const gaps: Record<Kind, number> = {
    tree: cfg.treeGap,
    rock: cfg.rockGap,
    log: cfg.logGap,
    stump: cfg.stumpGap,
  };

  const trees: FieldGroveSeat[] = [];
  const rocks: FieldRockSeat[] = [];
  const logs: FieldLogSeat[] = [];
  const stumps: FieldStumpSeat[] = [];
  const placed: { cellX: number; cellY: number }[] = [];
  const byKind: Record<Kind, { cellX: number; cellY: number }[]> = {
    tree: [],
    rock: [],
    log: [],
    stump: [],
  };

  const taken = new Set<string>();

  for (const seat of shuffle(candidates, rand)) {
    if (placed.length >= cfg.maxTotal) break;
    const key = cellKey(seat.cellX, seat.cellY);
    if (taken.has(key)) continue;
    if (rand() > cfg.scatterKeep) {
      rejected.scatter += 1;
      continue;
    }
    if (nearest(seat, placed) < cfg.betweenKinds) {
      rejected.density += 1;
      continue;
    }
    const nearby = countWithin(seat, placed, cfg.localDensityRadius);
    if (nearby > cfg.localDensityMax) {
      rejected.density += 1;
      continue;
    }
    if (nearby === cfg.localDensityMax && rand() > cfg.pairChance) {
      rejected.density += 1;
      continue;
    }

    const kinds = (["tree", "rock", "log", "stump"] as const).filter((kind) => {
      if (remaining[kind] <= 0) return false;
      if (nearest(seat, byKind[kind]) < gaps[kind]) return false;
      return true;
    });
    if (kinds.length === 0) continue;

    const weight = kinds.reduce((sum, kind) => sum + weights[kind], 0);
    let ticket = rand() * weight;
    let chosen = kinds[0]!;
    for (const kind of kinds) {
      ticket -= weights[kind];
      if (ticket <= 0) {
        chosen = kind;
        break;
      }
    }

    const flip = rand() < 0.5;
    if (chosen === "tree") trees.push({ ...seat, stage: "small", flip });
    else if (chosen === "rock") rocks.push({ ...seat, stage: "small", flip });
    else if (chosen === "log") logs.push({ ...seat, flip, rotateDeg: 0 });
    else stumps.push({ ...seat, flip });

    remaining[chosen] -= 1;
    byKind[chosen].push(seat);
    placed.push(seat);
    taken.add(key);
  }

  return {
    trees: sortByPaint(trees),
    rocks: sortByPaint(rocks),
    logs: sortByPaint(logs),
    stumps: sortByPaint(stumps),
    candidates: candidates.length,
    candidateSpan:
      candidates.length === 0
        ? { minX: 0, maxX: 0, minY: 0, maxY: 0 }
        : {
            minX: Math.min(...candidates.map((seat) => seat.cellX)),
            maxX: Math.max(...candidates.map((seat) => seat.cellX)),
            minY: Math.min(...candidates.map((seat) => seat.cellY)),
            maxY: Math.max(...candidates.map((seat) => seat.cellY)),
          },
    rejected,
  };
}

/** Frozen after the sparse interior plant. Outer forest seats stay separate. */
export const FIELD_ACTIVE_GROVE_SEATS: readonly FieldGroveSeat[] = [
  { cellX: -29, cellY: -23, stage: "small", flip: false },
  { cellX: -20, cellY: -10, stage: "small", flip: false },
  { cellX: -6, cellY: -21, stage: "small", flip: true },
];

export const FIELD_ACTIVE_ROCK_SEATS: readonly FieldRockSeat[] = [
  { cellX: -33, cellY: -23, stage: "small", flip: true },
  { cellX: -12, cellY: -20, stage: "small", flip: false },
];

export const FIELD_ACTIVE_LOG_SEATS: readonly FieldLogSeat[] = [
  { cellX: -14, cellY: -11, flip: true, rotateDeg: 0 },
];

export const FIELD_ACTIVE_STUMP_SEATS: readonly FieldStumpSeat[] = [
  { cellX: -23, cellY: -28, flip: false },
  { cellX: -12, cellY: -28, flip: false },
];

export const ACTIVE_ZONE_NATURE_REJECTS: ActiveZoneNatureRejects = {
  notInterior: 248,
  occupied: 166,
  building: 272,
  road: 77,
  stub: 0,
  lantern: 21,
  landmark: 0,
  existingNature: 28,
  region: 7,
  noise: 3,
  nearBorder: 2,
  density: 37,
  scatter: 0,
};
