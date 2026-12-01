/**
 * Decorative wooden fences. Sparse props on free grass inside
 * the active island. Does not move farm objects, stubs, paths,
 * lanterns, grove, rocks, logs, or stumps.
 */

import alongUrl from "@/assets/field-fence.webp";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import {
  fieldFenceArtStyle,
  fenceSpriteExtents,
  type FieldFenceFacing,
} from "@/lib/fieldFenceArt";
import {
  FIELD_FENCE_SCALE,
  fieldFenceSortZ,
  generateFieldFenceSeats,
} from "@/lib/fieldFences";
import { natureSpriteClipLayout } from "@/lib/fieldNatureDensity";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

/**
 * Second facing uses a horizontal mirror of the same PNG until a
 * dedicated perpendicular raster exists. A small align-rotate sits
 * the rails on the 2:1 cell diagonals — not a 90° spin of the art.
 */
export const FIELD_FENCE_BOOT_URL = alongUrl;

const FENCE_URL: Record<FieldFenceFacing, string> = {
  along: FIELD_FENCE_BOOT_URL,
  across: FIELD_FENCE_BOOT_URL,
};

export default function FieldFences() {
  const seats = useMemo(() => generateFieldFenceSeats(), []);

  return (
    <div
      className="field-fence-layer"
      data-field-fence-layer="true"
      data-nature-layer-width={WORLD_WIDTH}
      data-nature-layer-height={WORLD_HEIGHT}
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const plant = cellCenter(seat.cellX, seat.cellY);
        const css = worldPointToCss(plant);
        const art = fieldFenceArtStyle(
          seat.facing,
          FIELD_FENCE_SCALE,
          seat.flip,
        );
        const clip = natureSpriteClipLayout(
          plant,
          fenceSpriteExtents(seat.facing, seat.flip, FIELD_FENCE_SCALE),
        );
        const img = (
          <img
            className="field-fence-art"
            data-field-boot-art=""
            src={FENCE_URL[seat.facing]}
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
            key={`${seat.facing}:${seat.cellX},${seat.cellY}`}
            className="field-fence-host"
            data-field-fence="true"
            data-fence-facing={seat.facing}
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            data-world-x={plant.x}
            data-world-y={plant.bottom}
            data-render-x={css.left}
            data-render-y={css.bottom}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldFenceSortZ(seat.cellX, seat.cellY),
            }}
          >
            {clip.clipPath ? (
              <div
                className="field-fence-art-clip"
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
              kind="fence"
            />
          </div>
        );
      })}
    </div>
  );
}
