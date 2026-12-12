/**
 * Per-asset ground contact in native PNG pixels.
 * This is the only link between a sprite and its iso tile:
 * tileCenter === scaled(groundAnchor).
 *
 * Do not derive these from the image center or the opaque bbox.
 * Tune a single pair to slide that object on its pad.
 * FIELD_OBJECT_PAD_NUDGE then slides all five farm sprites together.
 */

export type ObjectGroundAnchorId =
  | "appleTree"
  | "safe"
  | "warehouse"
  | "factory"
  | "yard";

export type GroundAnchor = {
  x: number;
  y: number;
};

/**
 * Visual feet on each source WebP (512×512).
 * These are the previous 1024 anchors halved: the canvas was scaled
 * uniformly, and the building base did not move inside the frame.
 * appleTree — trunk where it meets the ground.
 * Others — bottom-center of the building's own base.
 */
export const OBJECT_GROUND_ANCHORS: Record<
  ObjectGroundAnchorId,
  GroundAnchor
> = {
  appleTree: { x: 247.5, y: 460.5 },
  safe: { x: 256.5, y: 431.5 },
  warehouse: { x: 235, y: 440 },
  factory: { x: 280, y: 425 },
  yard: { x: 250, y: 410 },
};

export const FIELD_ID_TO_GROUND_ANCHOR = {
  tree: "appleTree",
  vault: "safe",
  warehouse: "warehouse",
  factory: "factory",
  dvorishche: "yard",
} as const;

export type FieldGroundAnchorObjectId = keyof typeof FIELD_ID_TO_GROUND_ANCHOR;

/** Temporary overlay: red = PNG groundAnchor, blue = tile center. */
export const ISO_TILE_ANCHOR_DEBUG = false;

export function isFieldGroundAnchorObjectId(
  id: string,
): id is FieldGroundAnchorObjectId {
  return id in FIELD_ID_TO_GROUND_ANCHOR;
}

export function objectGroundAnchorByFieldId(
  id: string,
): GroundAnchor | null {
  if (!isFieldGroundAnchorObjectId(id)) return null;
  return OBJECT_GROUND_ANCHORS[FIELD_ID_TO_GROUND_ANCHOR[id]];
}

/**
 * Shared slide toward the near (camera) vertex of the 2×2 pad —
 * straight down on the 2:1 diamond, not along +X. Pad and cells stay.
 */
export const FIELD_OBJECT_PAD_NUDGE = { x: 0, y: 3 } as const;

/** Extra slide on top of the shared nudge. Factory conveyor hangs off the near edge. */
export const FIELD_OBJECT_PAD_NUDGE_EXTRA: Partial<
  Record<ObjectGroundAnchorId, { x: number; y: number }>
> = {
  factory: { x: 4, y: -2 },
};

export function padPlantPoint(
  tile: { x: number; y: number },
  id?: ObjectGroundAnchorId,
): { x: number; y: number } {
  const extra = id ? FIELD_OBJECT_PAD_NUDGE_EXTRA[id] : undefined;
  return {
    x: tile.x + FIELD_OBJECT_PAD_NUDGE.x + (extra?.x ?? 0),
    y: tile.y + FIELD_OBJECT_PAD_NUDGE.y + (extra?.y ?? 0),
  };
}

/**
 * PNG top-left from the user's attachment rule:
 *   plantPoint = objectScreen + groundAnchor * artScale
 * so objectScreen = plantPoint - groundAnchor * artScale.
 */
export function plantRasterOnTileCenter(
  tileCenter: { x: number; y: number },
  artScale: number,
  anchor: GroundAnchor,
): { left: number; top: number } {
  return {
    left: tileCenter.x - anchor.x * artScale,
    top: tileCenter.y - anchor.y * artScale,
  };
}

/** Same as objectScreen + groundAnchor * artScale. */
export function groundAnchorOnScreen(
  objectScreen: { left: number; top: number },
  artScale: number,
  anchor: GroundAnchor,
): { x: number; y: number } {
  return {
    x: objectScreen.left + anchor.x * artScale,
    y: objectScreen.top + anchor.y * artScale,
  };
}

