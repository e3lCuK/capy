/**
 * Seeded 1-cell dirt-path network on the Kapitsa iso grid.
 * Does not move farm seats, stubs, or invent a second coordinate space.
 *
 * Topology: MST of farm buildings, then a short spur to every locked lot,
 * then a few decorative dead-ends. No parallel extras, no plaza fills.
 */

import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { isCellActive } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

export const ORTHO_NEIGHBORS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
] as const;

export const FIELD_PATH_NETWORK_DEFAULTS = {
  seed: 20260924,
  extraConnections: 0,
  maxPathLength: 36,
  minObjectDistance: 3,
  /** Extra Chebyshev ring beyond the 2×2 pad. */
  objectBlockRadius: 0,
  decorativeDeadEnds: 4,
  decorativeLengthMin: 3,
  decorativeLengthMax: 5,
  minDecoSeparation: 5,
} as const;

export type FieldPathNetworkOptions = {
  seed: number;
  extraConnections: number;
  maxPathLength: number;
  minObjectDistance: number;
  objectBlockRadius: number;
  decorativeDeadEnds: number;
  decorativeLengthMin: number;
  decorativeLengthMax: number;
  minDecoSeparation: number;
};

export type FieldPathNodeKind = "farm" | "stub" | "deco";

export type FieldPathNode = {
  id: string;
  cellX: number;
  cellY: number;
  kind: FieldPathNodeKind;
};

export type FieldPathCell = {
  cellX: number;
  cellY: number;
};

/** Two tiles from the side path to the dvorishche front access. */
export const FIELD_PATH_DVORISHCHE_APPROACH: FieldPathCell[] = [
  { cellX: -13, cellY: -22 },
  { cellX: -12, cellY: -22 },
];

export type FieldPathEdge = {
  from: string;
  to: string;
  kind: "mst" | "spur" | "deco";
  cells: FieldPathCell[];
};

export type FieldPathNetwork = {
  options: FieldPathNetworkOptions;
  nodes: FieldPathNode[];
  cells: FieldPathCell[];
  edges: FieldPathEdge[];
};

export function cellKey(cellX: number, cellY: number): string {
  return `${cellX},${cellY}`;
}

export function parseCellKey(key: string): FieldPathCell {
  const [x, y] = key.split(",");
  return { cellX: Number(x), cellY: Number(y) };
}

export function manhattanCells(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.abs(a.cellX - b.cellX) + Math.abs(a.cellY - b.cellY);
}

export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function fieldFarmNodes(): FieldPathNode[] {
  return FARM_CLUSTER_OBJECT_IDS.map((id) => ({
    id,
    cellX: FIELD_ISO_OBJECTS[id].cellX,
    cellY: FIELD_ISO_OBJECTS[id].cellY,
    kind: "farm" as const,
  }));
}

export function fieldStubNodes(): FieldPathNode[] {
  return FIELD_STUB_SEATS.map((seat) => ({
    id: `stub:${seat.cellX},${seat.cellY}`,
    cellX: seat.cellX,
    cellY: seat.cellY,
    kind: "stub" as const,
  }));
}

/** Required junctions: built farm objects + locked construction lots. */
export function fieldPathNodes(): FieldPathNode[] {
  return [...fieldFarmNodes(), ...fieldStubNodes()];
}

/** Seats whose 2×2 pads paths may not enter. */
export function fieldPathObstacles(): FieldPathNode[] {
  return fieldPathNodes();
}

/**
 * 2×2 pad centered on the seat (seat + four ortho neighbors),
 * plus an optional extra Chebyshev ring.
 */
export function blockedCellsForSeat(
  seat: { cellX: number; cellY: number },
  extraRadius = 0,
): FieldPathCell[] {
  const cells: FieldPathCell[] = [{ cellX: seat.cellX, cellY: seat.cellY }];
  for (const dir of ORTHO_NEIGHBORS) {
    cells.push({ cellX: seat.cellX + dir.dx, cellY: seat.cellY + dir.dy });
  }
  const extra = Math.max(0, Math.floor(extraRadius));
  if (extra > 0) {
    const seen = new Set(cells.map((cell) => cellKey(cell.cellX, cell.cellY)));
    for (let dx = -extra; dx <= extra; dx += 1) {
      for (let dy = -extra; dy <= extra; dy += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) > extra) continue;
        const cell = { cellX: seat.cellX + dx, cellY: seat.cellY + dy };
        const key = cellKey(cell.cellX, cell.cellY);
        if (seen.has(key)) continue;
        seen.add(key);
        cells.push(cell);
      }
    }
  }
  return cells;
}

export function collectBlockedCells(
  nodes: FieldPathNode[],
  extraRadius: number,
): Set<string> {
  const blocked = new Set<string>();
  for (const node of nodes) {
    for (const cell of blockedCellsForSeat(node, extraRadius)) {
      blocked.add(cellKey(cell.cellX, cell.cellY));
    }
  }
  return blocked;
}

export function accessCellsForNode(
  node: FieldPathNode,
  blocked: Set<string>,
): FieldPathCell[] {
  const seen = new Set<string>();
  const access: FieldPathCell[] = [];
  for (const pad of blockedCellsForSeat(node, 0)) {
    for (const dir of ORTHO_NEIGHBORS) {
      const cellX = pad.cellX + dir.dx;
      const cellY = pad.cellY + dir.dy;
      const key = cellKey(cellX, cellY);
      if (seen.has(key) || blocked.has(key) || !isCellActive(cellX, cellY)) {
        continue;
      }
      seen.add(key);
      access.push({ cellX, cellY });
    }
  }
  return access;
}

export function pathHasTwoCellBlock(cells: Iterable<FieldPathCell | string>): boolean {
  const set = new Set<string>();
  for (const cell of cells) {
    set.add(typeof cell === "string" ? cell : cellKey(cell.cellX, cell.cellY));
  }
  for (const key of set) {
    const { cellX, cellY } = parseCellKey(key);
    if (
      set.has(cellKey(cellX + 1, cellY)) &&
      set.has(cellKey(cellX, cellY + 1)) &&
      set.has(cellKey(cellX + 1, cellY + 1))
    ) {
      return true;
    }
  }
  return false;
}

export function pathGraphIsConnected(cells: FieldPathCell[]): boolean {
  if (cells.length <= 1) return true;
  const set = new Set(cells.map((cell) => cellKey(cell.cellX, cell.cellY)));
  const start = cells[0];
  const queue = [cellKey(start.cellX, start.cellY)];
  const seen = new Set(queue);
  while (queue.length) {
    const key = queue.shift()!;
    const { cellX, cellY } = parseCellKey(key);
    for (const dir of ORTHO_NEIGHBORS) {
      const next = cellKey(cellX + dir.dx, cellY + dir.dy);
      if (!set.has(next) || seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen.size === set.size;
}

export function nodeTouchesPath(
  node: FieldPathNode,
  path: Set<string>,
  extraRadius = 0,
): boolean {
  for (const pad of blockedCellsForSeat(node, extraRadius)) {
    if (path.has(cellKey(pad.cellX, pad.cellY))) return true;
    for (const dir of ORTHO_NEIGHBORS) {
      if (path.has(cellKey(pad.cellX + dir.dx, pad.cellY + dir.dy))) {
        return true;
      }
    }
  }
  return false;
}

export function requiredNodesConnected(
  nodes: FieldPathNode[],
  cells: FieldPathCell[],
  extraRadius: number,
): boolean {
  const required = nodes.filter((node) => node.kind === "farm" || node.kind === "stub");
  if (required.length === 0) return true;
  const path = new Set(cells.map((cell) => cellKey(cell.cellX, cell.cellY)));
  if (!required.every((node) => nodeTouchesPath(node, path, extraRadius))) {
    return false;
  }
  if (cells.length === 0) return required.length <= 1;
  return pathGraphIsConnected(cells);
}

/** @deprecated use requiredNodesConnected */
export function farmObjectsConnected(
  nodes: FieldPathNode[],
  cells: FieldPathCell[],
  extraRadius: number,
): boolean {
  const farms = nodes.filter((node) => node.kind === "farm");
  return requiredNodesConnected(farms, cells, extraRadius);
}

export function sortPathCellsForPaint(cells: FieldPathCell[]): FieldPathCell[] {
  return cells.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

function envNumber(name: string): number | undefined {
  const raw = (import.meta.env as Record<string, string | undefined>)[name];
  if (raw == null || raw === "") return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function resolveFieldPathNetworkOptions(
  overrides: Partial<FieldPathNetworkOptions> = {},
): FieldPathNetworkOptions {
  return {
    seed: overrides.seed ?? envNumber("VITE_FIELD_PATH_SEED") ?? FIELD_PATH_NETWORK_DEFAULTS.seed,
    extraConnections:
      overrides.extraConnections ??
      envNumber("VITE_FIELD_PATH_EXTRA") ??
      FIELD_PATH_NETWORK_DEFAULTS.extraConnections,
    maxPathLength:
      overrides.maxPathLength ??
      envNumber("VITE_FIELD_PATH_MAX_LENGTH") ??
      FIELD_PATH_NETWORK_DEFAULTS.maxPathLength,
    minObjectDistance:
      overrides.minObjectDistance ??
      envNumber("VITE_FIELD_PATH_MIN_DISTANCE") ??
      FIELD_PATH_NETWORK_DEFAULTS.minObjectDistance,
    objectBlockRadius:
      overrides.objectBlockRadius ??
      envNumber("VITE_FIELD_PATH_BLOCK_RADIUS") ??
      FIELD_PATH_NETWORK_DEFAULTS.objectBlockRadius,
    decorativeDeadEnds:
      overrides.decorativeDeadEnds ??
      envNumber("VITE_FIELD_PATH_DECO") ??
      FIELD_PATH_NETWORK_DEFAULTS.decorativeDeadEnds,
    decorativeLengthMin:
      overrides.decorativeLengthMin ?? FIELD_PATH_NETWORK_DEFAULTS.decorativeLengthMin,
    decorativeLengthMax:
      overrides.decorativeLengthMax ?? FIELD_PATH_NETWORK_DEFAULTS.decorativeLengthMax,
    minDecoSeparation:
      overrides.minDecoSeparation ?? FIELD_PATH_NETWORK_DEFAULTS.minDecoSeparation,
  };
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

function wouldWidenSet(cellX: number, cellY: number, taken: Set<string>): boolean {
  const has = (dx: number, dy: number) => taken.has(cellKey(cellX + dx, cellY + dy));
  return (
    (has(1, 0) && has(0, 1) && has(1, 1)) ||
    (has(-1, 0) && has(0, 1) && has(-1, 1)) ||
    (has(1, 0) && has(0, -1) && has(1, -1)) ||
    (has(-1, 0) && has(0, -1) && has(-1, -1))
  );
}

function walkIsLegal(
  cells: FieldPathCell[],
  blocked: Set<string>,
  committed: Set<string>,
): boolean {
  const growing = new Set(committed);
  for (const cell of cells) {
    const key = cellKey(cell.cellX, cell.cellY);
    if (blocked.has(key)) return false;
    if (!isCellActive(cell.cellX, cell.cellY)) return false;
    if (wouldWidenSet(cell.cellX, cell.cellY, growing)) return false;
    growing.add(key);
  }
  return true;
}

function axisWalk(
  start: FieldPathCell,
  goal: FieldPathCell,
  horizontalFirst: boolean,
): FieldPathCell[] {
  const cells: FieldPathCell[] = [{ cellX: start.cellX, cellY: start.cellY }];
  let x = start.cellX;
  let y = start.cellY;
  const stepX = goal.cellX === x ? 0 : goal.cellX > x ? 1 : -1;
  const stepY = goal.cellY === y ? 0 : goal.cellY > y ? 1 : -1;
  if (horizontalFirst) {
    while (x !== goal.cellX) {
      x += stepX;
      cells.push({ cellX: x, cellY: y });
    }
    while (y !== goal.cellY) {
      y += stepY;
      cells.push({ cellX: x, cellY: y });
    }
  } else {
    while (y !== goal.cellY) {
      y += stepY;
      cells.push({ cellX: x, cellY: y });
    }
    while (x !== goal.cellX) {
      x += stepX;
      cells.push({ cellX: x, cellY: y });
    }
  }
  return cells;
}

function onCameFromPath(
  cameFrom: Map<string, string | null>,
  startKey: string,
  targetKey: string,
): boolean {
  let key: string | null = startKey;
  while (key) {
    if (key === targetKey) return true;
    key = cameFrom.get(key) ?? null;
  }
  return false;
}

function reconstructPath(
  cameFrom: Map<string, string | null>,
  endKey: string,
): FieldPathCell[] {
  const cells: FieldPathCell[] = [];
  let key: string | null = endKey;
  while (key) {
    cells.push(parseCellKey(key));
    key = cameFrom.get(key) ?? null;
  }
  cells.reverse();
  return cells;
}

function routeAStar(
  starts: FieldPathCell[],
  goals: FieldPathCell[],
  blocked: Set<string>,
  committed: Set<string>,
  maxLength: number,
): FieldPathCell[] | null {
  if (starts.length === 0 || goals.length === 0) return null;
  const goalKeys = new Set(goals.map((cell) => cellKey(cell.cellX, cell.cellY)));
  for (const start of starts) {
    if (goalKeys.has(cellKey(start.cellX, start.cellY))) return [start];
  }

  type Open = { cellX: number; cellY: number; g: number; f: number };
  const open: Open[] = [];
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, string | null>();

  const heuristic = (cellX: number, cellY: number) => {
    let best = Infinity;
    for (const goal of goals) {
      const d = Math.abs(cellX - goal.cellX) + Math.abs(cellY - goal.cellY);
      if (d < best) best = d;
    }
    return best;
  };

  for (const start of starts) {
    const key = cellKey(start.cellX, start.cellY);
    if (blocked.has(key) && !goalKeys.has(key)) continue;
    gScore.set(key, 0);
    cameFrom.set(key, null);
    open.push({
      cellX: start.cellX,
      cellY: start.cellY,
      g: 0,
      f: heuristic(start.cellX, start.cellY),
    });
  }

  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i += 1) {
      const a = open[i]!;
      const b = open[best]!;
      if (a.f < b.f || (a.f === b.f && a.g < b.g)) best = i;
    }
    const current = open.splice(best, 1)[0]!;
    const currentKey = cellKey(current.cellX, current.cellY);
    const knownG = gScore.get(currentKey);
    if (knownG != null && current.g > knownG) continue;
    if (goalKeys.has(currentKey)) return reconstructPath(cameFrom, currentKey);

    for (const dir of ORTHO_NEIGHBORS) {
      const cellX = current.cellX + dir.dx;
      const cellY = current.cellY + dir.dy;
      const nextKey = cellKey(cellX, cellY);
      if (blocked.has(nextKey)) continue;
      if (!isCellActive(cellX, cellY)) continue;
      const taken = (dx: number, dy: number) => {
        const key = cellKey(cellX + dx, cellY + dy);
        return committed.has(key) || onCameFromPath(cameFrom, currentKey, key);
      };
      if (
        (taken(1, 0) && taken(0, 1) && taken(1, 1)) ||
        (taken(-1, 0) && taken(0, 1) && taken(-1, 1)) ||
        (taken(1, 0) && taken(0, -1) && taken(1, -1)) ||
        (taken(-1, 0) && taken(0, -1) && taken(-1, -1))
      ) {
        continue;
      }
      const step = committed.has(nextKey) ? 0.3 : 1;
      const g = current.g + step;
      if (g > maxLength) continue;
      if (g >= (gScore.get(nextKey) ?? Infinity)) continue;
      gScore.set(nextKey, g);
      cameFrom.set(nextKey, currentKey);
      open.push({ cellX, cellY, g, f: g + heuristic(cellX, cellY) });
    }
  }
  return null;
}

function routeOrthoPath(
  starts: FieldPathCell[],
  goals: FieldPathCell[],
  blocked: Set<string>,
  committed: Set<string>,
  maxLength: number,
): FieldPathCell[] | null {
  if (starts.length === 0 || goals.length === 0) return null;

  let bestL: FieldPathCell[] | null = null;
  for (const start of starts) {
    for (const goal of goals) {
      if (manhattanCells(start, goal) > maxLength) continue;
      for (const horizontalFirst of [true, false]) {
        const walk = axisWalk(start, goal, horizontalFirst);
        if (walk.length - 1 > maxLength) continue;
        if (!walkIsLegal(walk, blocked, committed)) continue;
        if (!bestL || walk.length < bestL.length) bestL = walk;
      }
    }
  }
  if (bestL) return bestL;
  return routeAStar(starts, goals, blocked, committed, maxLength);
}

function mergeCells(target: Set<string>, cells: FieldPathCell[]): void {
  for (const cell of cells) {
    target.add(cellKey(cell.cellX, cell.cellY));
  }
}

function committedCells(committed: Set<string>): FieldPathCell[] {
  return [...committed].map(parseCellKey);
}

function nearestCommitted(
  from: FieldPathCell[],
  committed: Set<string>,
): FieldPathCell[] {
  if (committed.size === 0) return [];
  const cells = committedCells(committed);
  let best = Infinity;
  const nearest: FieldPathCell[] = [];
  for (const start of from) {
    for (const cell of cells) {
      const d = manhattanCells(start, cell);
      if (d < best) {
        best = d;
        nearest.length = 0;
        nearest.push(cell);
      } else if (d === best) {
        nearest.push(cell);
      }
    }
  }
  return nearest;
}

function pickDecorativeSpurs(
  committed: Set<string>,
  blocked: Set<string>,
  obstacles: FieldPathNode[],
  options: FieldPathNetworkOptions,
  rand: () => number,
): { node: FieldPathNode; cells: FieldPathCell[] }[] {
  const minLen = Math.max(2, options.decorativeLengthMin);
  const maxLen = Math.max(minLen, options.decorativeLengthMax);
  const pathList = committedCells(committed);
  const candidates: { node: FieldPathNode; cells: FieldPathCell[] }[] = [];

  for (const origin of pathList) {
    let degree = 0;
    for (const dir of ORTHO_NEIGHBORS) {
      if (committed.has(cellKey(origin.cellX + dir.dx, origin.cellY + dir.dy))) {
        degree += 1;
      }
    }
    if (degree !== 1 && degree !== 2) continue;

    for (const dir of ORTHO_NEIGHBORS) {
      const back = cellKey(origin.cellX - dir.dx, origin.cellY - dir.dy);
      if (degree === 2 && !committed.has(back)) continue;
      if (degree === 1 && committed.has(cellKey(origin.cellX + dir.dx, origin.cellY + dir.dy))) {
        continue;
      }

      const walk: FieldPathCell[] = [];
      let ok = true;
      for (let step = 1; step <= maxLen; step += 1) {
        const cell = {
          cellX: origin.cellX + dir.dx * step,
          cellY: origin.cellY + dir.dy * step,
        };
        const key = cellKey(cell.cellX, cell.cellY);
        if (blocked.has(key) || committed.has(key) || !isCellActive(cell.cellX, cell.cellY)) {
          ok = false;
          break;
        }
        if (wouldWidenSet(cell.cellX, cell.cellY, committed)) {
          ok = false;
          break;
        }
        const tooClose = obstacles.some(
          (node) => manhattanCells(cell, node) < options.minObjectDistance,
        );
        if (tooClose) {
          ok = false;
          break;
        }
        walk.push(cell);
      }
      if (!ok || walk.length < minLen) continue;
      const length =
        minLen + Math.floor(rand() * (walk.length - minLen + 1));
      const cells = walk.slice(0, length);
      const end = cells[cells.length - 1]!;
      candidates.push({
        node: {
          id: `deco:${end.cellX},${end.cellY}`,
          cellX: end.cellX,
          cellY: end.cellY,
          kind: "deco",
        },
        cells,
      });
    }
  }

  const picked: { node: FieldPathNode; cells: FieldPathCell[] }[] = [];
  for (const candidate of shuffle(candidates, rand)) {
    if (picked.length >= options.decorativeDeadEnds) break;
    const farEnough = picked.every(
      (other) =>
        manhattanCells(candidate.node, other.node) >= options.minDecoSeparation,
    );
    if (!farEnough) continue;
    if (!walkIsLegal(candidate.cells, blocked, committed)) continue;
    picked.push(candidate);
  }
  return picked;
}

export function generateFieldPathNetwork(
  overrides: Partial<FieldPathNetworkOptions> = {},
): FieldPathNetwork {
  const options = resolveFieldPathNetworkOptions(overrides);
  const farms = fieldFarmNodes();
  const stubs = fieldStubNodes();
  const obstacles = [...farms, ...stubs];
  const blocked = collectBlockedCells(obstacles, options.objectBlockRadius);
  const access = new Map<string, FieldPathCell[]>();
  for (const node of obstacles) {
    access.set(node.id, accessCellsForNode(node, blocked));
  }

  const committed = new Set<string>();
  const edges: FieldPathEdge[] = [];
  const decoNodes: FieldPathNode[] = [];

  const accept = (
    from: string,
    to: string,
    kind: FieldPathEdge["kind"],
    route: FieldPathCell[],
  ) => {
    mergeCells(committed, route);
    edges.push({ from, to, kind, cells: route });
  };

  const linkAccess = (
    from: FieldPathNode,
    toAccess: FieldPathCell[],
    kind: FieldPathEdge["kind"],
    cap: number,
    toId: string,
  ): boolean => {
    const starts = access.get(from.id) ?? [];
    const route = routeOrthoPath(starts, toAccess, blocked, committed, cap);
    if (!route || route.length === 0) return false;
    accept(from.id, toId, kind, route);
    return true;
  };

  const farmCap = Math.max(options.maxPathLength, 48);
  const farmLinked = new Set<string>();

  const attachFarm = (node: FieldPathNode, goals: FieldPathCell[], toId: string) => {
    const starts = access.get(node.id) ?? [];
    const route = routeOrthoPath(starts, goals, blocked, committed, farmCap);
    if (!route || route.length === 0) return false;
    accept(node.id, toId, "mst", route);
    farmLinked.add(node.id);
    return true;
  };

  let seedPair: { a: FieldPathNode; b: FieldPathNode; dist: number } | null = null;
  for (let i = 0; i < farms.length; i += 1) {
    for (let j = i + 1; j < farms.length; j += 1) {
      const dist = manhattanCells(farms[i]!, farms[j]!);
      if (!seedPair || dist < seedPair.dist) {
        seedPair = { a: farms[i]!, b: farms[j]!, dist };
      }
    }
  }
  if (seedPair) {
    if (attachFarm(seedPair.a, access.get(seedPair.b.id) ?? [], seedPair.b.id)) {
      farmLinked.add(seedPair.b.id);
    }
  }

  while (farmLinked.size < farms.length) {
    let best: { node: FieldPathNode; dist: number } | null = null;
    for (const farm of farms) {
      if (farmLinked.has(farm.id)) continue;
      const ports = access.get(farm.id) ?? [];
      const near = nearestCommitted(ports, committed);
      if (near.length === 0) continue;
      const dist = Math.min(...ports.flatMap((port) =>
        near.map((cell) => manhattanCells(port, cell)),
      ));
      if (!best || dist < best.dist) best = { node: farm, dist };
    }
    if (!best) break;
    const goals = nearestCommitted(access.get(best.node.id) ?? [], committed);
    if (!attachFarm(best.node, goals, "network")) break;
  }

  const stubOrder = stubs.slice().sort((a, b) => {
    const da = Math.min(
      ...farms.map((farm) => manhattanCells(a, farm)),
    );
    const db = Math.min(
      ...farms.map((farm) => manhattanCells(b, farm)),
    );
    if (da !== db) return da - db;
    return a.id < b.id ? -1 : 1;
  });

  for (const stub of stubOrder) {
    const goals = nearestCommitted(access.get(stub.id) ?? [], committed);
    if (goals.length === 0) continue;
    linkAccess(stub, goals, "spur", options.maxPathLength, "network");
  }

  const rand = createSeededRng(options.seed);
  const spurs = pickDecorativeSpurs(
    committed,
    blocked,
    obstacles,
    options,
    rand,
  );
  for (const spur of spurs) {
    decoNodes.push(spur.node);
    accept("network", spur.node.id, "deco", spur.cells);
  }

  for (const farm of farms) {
    if (nodeTouchesPath(farm, committed, options.objectBlockRadius)) continue;
    const goals = nearestCommitted(access.get(farm.id) ?? [], committed);
    if (goals.length) {
      linkAccess(farm, goals, "mst", farmCap, "network");
    }
  }
  for (const stub of stubs) {
    if (nodeTouchesPath(stub, committed, options.objectBlockRadius)) continue;
    const goals = nearestCommitted(access.get(stub.id) ?? [], committed);
    if (goals.length) {
      linkAccess(stub, goals, "spur", farmCap, "network");
    }
  }

  if (walkIsLegal(FIELD_PATH_DVORISHCHE_APPROACH, blocked, committed)) {
    accept("network", "dvorishche", "mst", FIELD_PATH_DVORISHCHE_APPROACH);
  }

  const nodes = [...farms, ...stubs, ...decoNodes];
  const cells = sortPathCellsForPaint(committedCells(committed));
  return { options, nodes, cells, edges };
}
