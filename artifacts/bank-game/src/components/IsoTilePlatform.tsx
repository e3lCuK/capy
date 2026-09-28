/**
 * Tile pad under a farm object. Own world layer — never wraps building art.
 * Decorative sprite: uniform scale + plant, no scaleY / clip-path.
 */

import isoTileUrl from "@/assets/iso-tile.png";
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

export default function IsoTilePlatform({
  objectId,
}: {
  objectId: FieldIsoObjectId;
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
        src={isoTileUrl}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={style}
      />
      {ISO_TILE_ANCHOR_DEBUG ? <AnchorDebug objectId={objectId} /> : null}
    </span>
  );
}
