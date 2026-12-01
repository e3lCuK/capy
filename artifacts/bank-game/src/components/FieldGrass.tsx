/**
 * Decorative grass on free iso cells. Does not move other map objects.
 */

import grassUrl from "@/assets/field-grass.webp";

export const FIELD_GRASS_BOOT_URL = grassUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldGrassArtStyle, grassSpriteExtents } from "@/lib/fieldGrassArt";
import {
  fieldGrassSortZ,
  generateFieldGrassSeats,
} from "@/lib/fieldGrass";
import { natureSpriteClipLayout } from "@/lib/fieldNatureDensity";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export default function FieldGrass() {
  const seats = useMemo(() => generateFieldGrassSeats(), []);

  return (
    <div
      className="field-grass-layer"
      data-field-grass-layer="true"
      data-nature-layer-width={WORLD_WIDTH}
      data-nature-layer-height={WORLD_HEIGHT}
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const plant = cellCenter(seat.cellX, seat.cellY);
        const css = worldPointToCss(plant);
        const art = fieldGrassArtStyle(1, seat.flip);
        const clip = natureSpriteClipLayout(plant, grassSpriteExtents(seat.flip, 1));
        const img = (
          <img
            className="field-grass-art"
            data-field-boot-art=""
            src={FIELD_GRASS_BOOT_URL}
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
            key={`${seat.cellX},${seat.cellY}`}
            className="field-grass-host"
            data-field-grass="true"
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            data-world-x={plant.x}
            data-world-y={plant.bottom}
            data-render-x={css.left}
            data-render-y={css.bottom}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldGrassSortZ(seat.cellX, seat.cellY),
            }}
          >
            {clip.clipPath ? (
              <div
                className="field-grass-art-clip"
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
              kind="grass"
            />
          </div>
        );
      })}
    </div>
  );
}
