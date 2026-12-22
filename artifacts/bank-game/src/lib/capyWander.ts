/**
 * Client-only wander inside the pen. No clock is stored and no request is made.
 * The anchor may move only while the lower body stays inside the rails.
 */

export type CapyFacing = "left" | "right" | "away";

export type CapyMode = "idle" | "walk";

export type CapyHole = {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
};

export type CapyFootprint = readonly { dx: number; dy: number }[];

export type CapyPose = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  mode: CapyMode;
  facing: CapyFacing;
  remainingMs: number;
};

export const CAPY_WALK_SPEED_PX_PER_SEC = 18;
export const CAPY_IDLE_MIN_MS = 1400;
export const CAPY_IDLE_MAX_MS = 2600;

export function capyFootprintFits(
  x: number,
  y: number,
  hole: CapyHole,
  footprint: CapyFootprint,
): boolean {
  for (const point of footprint) {
    const metric =
      Math.abs(x + point.dx - hole.cx) / hole.halfW +
      Math.abs(y + point.dy - hole.cy) / hole.halfH;
    if (metric > 1) return false;
  }
  return true;
}

export function capyFacingFor(dx: number, _dy: number): CapyFacing {
  return dx < 0 ? "left" : "right";
}

const SIDE_MIN_PX = 12;
const SIDE_EXTRA_PX = 10;
const SIDE_DRIFT_PX = 3;

export function createCapyPose(hole: CapyHole, rand: () => number): CapyPose {
  return {
    x: hole.cx,
    y: hole.cy,
    tx: hole.cx,
    ty: hole.cy,
    mode: "idle",
    facing: "away",
    remainingMs: 700 + rand() * 500,
  };
}

function idlePause(rand: () => number): number {
  return CAPY_IDLE_MIN_MS + rand() * (CAPY_IDLE_MAX_MS - CAPY_IDLE_MIN_MS);
}

function idleAt(pose: CapyPose, rand: () => number): CapyPose {
  return {
    ...pose,
    tx: pose.x,
    ty: pose.y,
    mode: "idle",
    remainingMs: idlePause(rand),
  };
}

export function stepCapyPose(
  pose: CapyPose,
  dtMs: number,
  hole: CapyHole,
  footprintFor: (facing: CapyFacing) => CapyFootprint,
  rand: () => number,
): CapyPose {
  const dt = Math.max(0, Math.min(dtMs, 48));
  if (pose.mode === "idle") {
    const remaining = pose.remainingMs - dt;
    if (remaining > 0) return { ...pose, remainingMs: remaining };
    const first: Array<"left" | "right"> = rand() < 0.5 ? ["left", "right"] : ["right", "left"];
    for (const facing of first) {
      const sign = facing === "left" ? -1 : 1;
      const moving = footprintFor(facing);
      const standing = footprintFor("away");
      if (!capyFootprintFits(pose.x, pose.y, hole, moving)) continue;
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const dx = sign * (SIDE_MIN_PX + rand() * SIDE_EXTRA_PX);
        const dy = (rand() * 2 - 1) * SIDE_DRIFT_PX;
        const tx = pose.x + dx;
        const ty = pose.y + dy;
        if (!capyFootprintFits(tx, ty, hole, moving)) continue;
        if (!capyFootprintFits(tx, ty, hole, standing)) continue;
        return {
          ...pose,
          tx,
          ty,
          mode: "walk",
          facing,
          remainingMs: 0,
        };
      }
    }
    return { ...pose, remainingMs: 500 };
  }

  const dx = pose.tx - pose.x;
  const dy = pose.ty - pose.y;
  const dist = Math.hypot(dx, dy);
  const step = (CAPY_WALK_SPEED_PX_PER_SEC * dt) / 1000;
  if (dist <= step || dist < 0.8) return idleAt(pose, rand);
  const nx = pose.x + (dx / dist) * step;
  const ny = pose.y + (dy / dist) * step;
  if (!capyFootprintFits(nx, ny, hole, footprintFor(pose.facing))) {
    return idleAt(pose, rand);
  }
  return {
    ...pose,
    x: nx,
    y: ny,
  };
}
