/**
 * Procedural 1-cell dirt paths behind farm pads and sprites.
 * Seats and object art stay unchanged.
 */

import pathTileUrl from "@/assets/path-tile.webp";

export const FIELD_PATH_BOOT_URL = pathTileUrl;
import {
  cellKey,
  generateFieldPathNetwork,
  sortPathCellsForPaint,
} from "@/lib/fieldPathNetwork";
import {
  PATH_TILE_HEIGHT,
  pathTileArtStyle,
  pathTileFaceStyle,
  pathTileHostStyle,
  pathTileSideSEStyle,
  pathTileSideSWStyle,
} from "@/lib/fieldPathTile";
import { ISO_TILE_HALF_HEIGHT, cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export default function FieldPathLayer() {
  const cells = useMemo(
    () => sortPathCellsForPaint(generateFieldPathNetwork().cells),
    [],
  );
  const keys = useMemo(
    () => new Set(cells.map((cell) => cellKey(cell.cellX, cell.cellY))),
    [cells],
  );
  const host = pathTileHostStyle();
  const face = pathTileFaceStyle();
  const art = pathTileArtStyle();
  const sideSE = pathTileSideSEStyle();
  const sideSW = pathTileSideSWStyle();

  return (
    <div
      className="field-path-layer"
      data-field-path-layer="true"
      data-path-tile-height={PATH_TILE_HEIGHT}
      aria-hidden="true"
    >
      {cells.map((cell) => {
        const center = cellCenter(cell.cellX, cell.cellY);
        const css = worldPointToCss({
          x: center.x,
          bottom: center.bottom - ISO_TILE_HALF_HEIGHT - PATH_TILE_HEIGHT,
        });
        const showSE = !keys.has(cellKey(cell.cellX + 1, cell.cellY));
        const showSW = !keys.has(cellKey(cell.cellX, cell.cellY + 1));
        return (
          <div
            key={`${cell.cellX},${cell.cellY}`}
            className="field-path-host"
            data-field-path-cell="true"
            data-field-path-clip="slab"
            data-iso-cell-x={cell.cellX}
            data-iso-cell-y={cell.cellY}
            style={{ left: css.left, bottom: css.bottom, ...host }}
          >
            {showSE ? (
              <span
                className="field-path-side field-path-side--se"
                data-field-path-side="se"
                style={sideSE}
              />
            ) : null}
            {showSW ? (
              <span
                className="field-path-side field-path-side--sw"
                data-field-path-side="sw"
                style={sideSW}
              />
            ) : null}
            <span className="field-path-face" style={face}>
              <img
                className="field-path-art"
                data-field-boot-art=""
                src={FIELD_PATH_BOOT_URL}
                alt=""
                draggable={false}
                aria-hidden="true"
                style={art}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}
