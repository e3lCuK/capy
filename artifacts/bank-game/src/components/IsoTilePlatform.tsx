/**
 * Tile pad under a farm object. Own world layer — never wraps building art.
 * Decorative sprite: uniform scale + plant, no scaleY / clip-path.
 */

import isoTileUrl from "@/assets/iso-tile.webp";

export const ISO_TILE_BOOT_URL = isoTileUrl;
import {
  isoObjectAnchor,
  isoTileArtStyle,
  isoTileFootprint,
  isoTilePlatformOriginStyle,
  plantedGroundAnchorInBox,
  tileCenterInBox,
} from "@/lib/isoTilePlatform";
import { ISO_TILE_ANCHOR_DEBUG } from "@/lib/objectGroundAnchors";
import type { FieldIsoObjectId } from "@/lib/fieldIsoObjects";
import type { EnergyOutlineTone } from "@/lib/objectEnergyCloud";

function AnchorDebug({ objectId }: { objectId: FieldIsoObjectId }) {
  const tile = tileCenterInBox(objectId);
  const ground = plantedGroundAnchorInBox(objectId);
  const origin = isoObjectAnchor(objectId);
  if (!tile || !ground || !origin) return null;
  const dx = ground.x - tile.x;
  const dy = ground.y - tile.y;
  const blueX = tile.x - origin.anchorX;
  const blueY = tile.y - origin.anchorY;
  const gap = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  return (
    <span
      className="iso-tile-anchor-debug"
      data-iso-tile-anchor-debug="true"
      data-iso-tile-anchor-gap={gap.toFixed(3)}
      aria-hidden="true"
    >
      <span
        className="iso-tile-anchor-debug-dot iso-tile-anchor-debug-dot--tile"
        data-iso-tile-debug-tile="true"
        style={{ left: blueX, top: blueY }}
      />
      <span
        className="iso-tile-anchor-debug-dot iso-tile-anchor-debug-dot--ground"
        data-iso-tile-debug-ground="true"
        style={{ left: blueX + dx, top: blueY + dy }}
      />
      {gap > 0.05 ? (
        <span
          className="iso-tile-anchor-debug-line"
          style={{
            left: blueX,
            top: blueY,
            width: gap,
            transform: `rotate(${angle}deg)`,
          }}
        />
      ) : null}
    </span>
  );
}

/** Outer edge of iso-tile.webp, just outside the stones. */
const ISO_TILE_OUTLINE =
  "447,0 -1,270 -12,284 -12,312 -9,324 7,336 438,602 497,605 949,337 961,321 961,287 949,273 504,1";

export default function IsoTilePlatform({
  objectId,
  highlight = false,
  stillHighlight = false,
  energyTone = null,
}: {
  objectId: FieldIsoObjectId;
  /** White edge pulse on this pad. Used for the built vault on tutorial stage 4. */
  highlight?: boolean;
  /** Same stone edge, opacity only. The rocket speech keeps the pad still. */
  stillHighlight?: boolean;
  /**
   * Stored-energy notice. Same stone edge as the tutorial stroke.
   * A tutorial stroke on this pad wins, so the two lines never stack.
   */
  energyTone?: EnergyOutlineTone | null;
}) {
  const footprint = isoTileFootprint(objectId);
  const anchor = isoObjectAnchor(objectId);
  const origin = isoTilePlatformOriginStyle(objectId);
  const style = isoTileArtStyle(objectId);
  if (!footprint || !anchor || !origin || !style) return null;

  return (
    <span
      className="iso-tile-platform"
      data-iso-tile-platform="true"
      data-iso-tile-object={objectId}
      data-iso-tile-cells={`${footprint.cellsX}x${footprint.cellsY}`}
      data-iso-tile-anchor={`${anchor.anchorX},${anchor.anchorY}`}
      data-grid-platform="true"
      style={origin}
      aria-hidden="true"
    >
      <img
        className="iso-tile-platform-art"
        data-field-boot-art=""
        src={ISO_TILE_BOOT_URL}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={style}
      />
      {stillHighlight ? (
        <span
          className="iso-tile-outline iso-tile-outline--still"
          data-tutorial-rocket-pad="true"
          aria-hidden="true"
          style={style}
        >
          <svg viewBox="0 0 950 606" preserveAspectRatio="none">
            <polygon points={ISO_TILE_OUTLINE} />
          </svg>
        </span>
      ) : highlight ? (
        <span
          className="iso-tile-outline"
          data-tutorial-vault-hint="true"
          aria-hidden="true"
          style={style}
        >
          <svg viewBox="0 0 950 606" preserveAspectRatio="none">
            <polygon points={ISO_TILE_OUTLINE} />
          </svg>
        </span>
      ) : energyTone ? (
        <span
          className="iso-tile-outline iso-tile-outline--energy"
          data-energy-outline="true"
          data-energy-tone={energyTone}
          aria-hidden="true"
          style={style}
        >
          <svg viewBox="0 0 950 606" preserveAspectRatio="none">
            <polygon points={ISO_TILE_OUTLINE} />
          </svg>
        </span>
      ) : null}
      {ISO_TILE_ANCHOR_DEBUG ? <AnchorDebug objectId={objectId} /> : null}
    </span>
  );
}
