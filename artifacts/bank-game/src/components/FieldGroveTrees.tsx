/**
 * Decorative pine stages. Clustered natural distribution around
 * the farm island. Does not move farm objects, stubs, paths,
 * lanterns, logs, or stumps.
 */

import smallUrl from "@/assets/field-grove-small.webp";
import mediumUrl from "@/assets/field-grove-medium.webp";
import largeUrl from "@/assets/field-grove-large.webp";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import {
  fieldGroveArtStyle,
  groveSpriteExtents,
} from "@/lib/fieldGroveArt";
import {
  FIELD_GROVE_SCALE,
  fieldGrovePaintZ,
  generateFieldGroveSeats,
  type FieldGroveStage,
} from "@/lib/fieldGroveTrees";
import { natureSpriteClipLayout } from "@/lib/fieldNatureDensity";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export const FIELD_GROVE_BOOT_URLS: Record<FieldGroveStage, string> = {
  small: smallUrl,
  medium: mediumUrl,
  large: largeUrl,
};

export default function FieldGroveTrees() {
  const seats = useMemo(() => generateFieldGroveSeats(), []);

  return (
    <div
      className="field-grove-layer"
      data-field-grove-layer="true"
      data-nature-layer-width={WORLD_WIDTH}
      data-nature-layer-height={WORLD_HEIGHT}
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const plant = cellCenter(seat.cellX, seat.cellY);
        const css = worldPointToCss(plant);
        const art = fieldGroveArtStyle(
          seat.stage,
          FIELD_GROVE_SCALE,
          seat.flip,
        );
        const clip = natureSpriteClipLayout(
          plant,
          groveSpriteExtents(seat.stage, seat.flip, FIELD_GROVE_SCALE),
        );
        const img = (
          <img
            className="field-grove-art"
            data-field-boot-art=""
            src={FIELD_GROVE_BOOT_URLS[seat.stage]}
            alt=""
            draggable={false}
            aria-hidden="true"
            style={
              clip.clipPath
                ? {
                    ...art,
                    left: Number(art.left) - clip.left,
                    bottom: Number(art.bottom) - clip.bottom,
                  }
                : art
            }
          />
        );
        return (
          <div
            key={`${seat.stage}:${seat.cellX},${seat.cellY}`}
            className="field-grove-host"
            data-field-grove="true"
            data-grove-stage={seat.stage}
            data-grove-id={`${seat.stage}:${seat.cellX},${seat.cellY}`}
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            data-world-x={plant.x}
            data-world-y={plant.bottom}
            data-render-x={css.left}
            data-render-y={css.bottom}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldGrovePaintZ(seat),
            }}
          >
            {clip.clipPath ? (
              <div
                className="field-grove-art-clip"
                data-nature-clip="true"
                style={{
                  left: clip.left,
                  bottom: clip.bottom,
                  width: clip.width,
                  height: clip.height,
                  clipPath: clip.clipPath,
                }}
              >
                {img}
              </div>
            ) : (
              img
            )}
            <IsoAnchorMarker
              cellX={seat.cellX}
              cellY={seat.cellY}
              index={index + 1}
              kind="grove"
            />
          </div>
        );
      })}
    </div>
  );
}
