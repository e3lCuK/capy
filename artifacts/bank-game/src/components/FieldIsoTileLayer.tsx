/**
 * Farm tile pads as a world layer behind every sprite.
 * Hosts apply transform (scale) and would otherwise stack their overflowing
 * pads above neighbors — e.g. the warehouse pad over the apple canopy.
 */

import IsoTilePlatform from "@/components/IsoTilePlatform";
import {
  FIELD_ISO_TILE_OBJECT_IDS,
  isoObjectAnchor,
} from "@/lib/isoTilePlatform";

export default function FieldIsoTileLayer() {
  return (
    <div className="iso-tile-layer" data-iso-tile-layer="true" aria-hidden="true">
      {FIELD_ISO_TILE_OBJECT_IDS.map((id) => {
        const box = isoObjectAnchor(id);
        if (!box) return null;
        return (
          <div
            key={id}
            className="iso-tile-seat"
            data-iso-tile-seat={id}
            style={{
              left: `calc(var(--field-world-${id}-x) - var(--field-camera-x))`,
              bottom: `calc(var(--field-iso-${id}-bottom) + var(--field-world-y-shift))`,
              width: box.boxW,
            }}
          >
            <IsoTilePlatform objectId={id} />
          </div>
        );
      })}
    </div>
  );
}
