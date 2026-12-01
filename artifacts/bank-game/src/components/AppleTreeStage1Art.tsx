/**
 * Stage I field tree: one clean raster (no apples).
 * Same 52×62 box as TreeSVG so scale, oval, and capital caption stay put.
 */

import bareUrl from "@/assets/apple-tree-stage1-bare.webp";

export const APPLE_TREE_BOOT_URL = bareUrl;
import { TREE_DISPLAY_SIZE } from "@/components/TreeSVG";
import { appleTreeStage1ImageStyle } from "@/lib/appleTreeStage1Art";
import { tileCenterInBox } from "@/lib/isoTilePlatform";

export default function AppleTreeStage1Art() {
  const [width, height] = TREE_DISPLAY_SIZE;

  return (
    <div
      className="apple-tree-stage1"
      data-apple-tree-stage1="true"
      style={{ width, height }}
    >
      <img
        className="apple-tree-stage1-img"
        data-field-boot-art=""
        src={APPLE_TREE_BOOT_URL}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={appleTreeStage1ImageStyle(tileCenterInBox("tree") ?? undefined)}
      />
      {/* Invisible stump for useV2TrunkAnchor — same class as TreeSVG. */}
      <span className="tree-trunk" aria-hidden="true" />
    </div>
  );
}
