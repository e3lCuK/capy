/**
 * Field-object size and trunk colors.
 * The play-field tree is apple-tree-stage1-bare.webp.
 * Wrap roots still read the trunk fill and the wood rim.
 */

/** Same field-object scale as warehouse / factory (52×44 art). A bit taller. */
export const TREE_DISPLAY_SIZE: [number, number] = [52, 62];
export const STAGE_DIMS: [number, number][] = [
  TREE_DISPLAY_SIZE,
  TREE_DISPLAY_SIZE,
  TREE_DISPLAY_SIZE,
  TREE_DISPLAY_SIZE,
  TREE_DISPLAY_SIZE,
];

/** Trunk fill per stage. Wrap roots use the same ramp. */
export const TREE_TRUNK_COLORS: readonly string[] = [
  "#9B7A52",
  "#8B6340",
  "#7a5330",
  "#6b4423",
  "#5a3a1a",
] as const;

export function getTreeTrunkColor(stage: number): string {
  const i = Math.min(4, Math.max(0, Math.trunc(Number(stage) || 0)));
  return TREE_TRUNK_COLORS[i] ?? TREE_TRUNK_COLORS[0];
}

/** Trunk / wrap-root rim — one token for every stage. */
export const TREE_WOOD_EDGE = "#5c3a1a";
export const TREE_WOOD_STROKE = 1.05;
