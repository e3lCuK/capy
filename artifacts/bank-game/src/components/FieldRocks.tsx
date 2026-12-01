/**
 * Decorative rocks from the explicit small and medium seat lists.
 * Does not move farm objects, stubs, paths, lanterns, logs,
 * stumps, or pines.
 */

import smallUrl from "@/assets/field-rock-small.webp";
import mediumUrl from "@/assets/field-rock-medium.webp";
import largeUrl from "@/assets/field-rock-large.webp";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldRockArtStyle, rockSpriteExtents } from "@/lib/fieldRockArt";
import {
  FIELD_ROCK_SCALE,
  fieldRockSortZ,
  generateFieldRockSeats,
  type FieldRockStage,
} from "@/lib/fieldRocks";
import { natureSpriteClipLayout } from "@/lib/fieldNatureDensity";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export const FIELD_ROCK_BOOT_URLS: Record<FieldRockStage, string> = {
  small: smallUrl,
  medium: mediumUrl,
  large: largeUrl,
};

export default function FieldRocks() {
  const seats = useMemo(() => generateFieldRockSeats(), []);

  return (
    <div
      className="field-rock-layer"
      data-field-rock-layer="true"
      data-nature-layer-width={WORLD_WIDTH}
      data-nature-layer-height={WORLD_HEIGHT}
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const plant = cellCenter(seat.cellX, seat.cellY);
        const css = worldPointToCss(plant);
        const art = fieldRockArtStyle(
          seat.stage,
          FIELD_ROCK_SCALE,
          seat.flip,
        );
        const clip = natureSpriteClipLayout(
          plant,
          rockSpriteExtents(seat.stage, seat.flip, FIELD_ROCK_SCALE),
        );
        const img = (
          <img
            className="field-rock-art"
            data-field-boot-art=""
            src={FIELD_ROCK_BOOT_URLS[seat.stage]}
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
            className="field-rock-host"
            data-field-rock="true"
            data-rock-stage={seat.stage}
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            data-world-x={plant.x}
            data-world-y={plant.bottom}
            data-render-x={css.left}
            data-render-y={css.bottom}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldRockSortZ(seat.cellX, seat.cellY),
            }}
          >
            {clip.clipPath ? (
              <div
                className="field-rock-art-clip"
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
              kind="rock"
            />
          </div>
        );
      })}
    </div>
  );
}
