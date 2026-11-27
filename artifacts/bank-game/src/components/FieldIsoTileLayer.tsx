/**
 * Farm tile pads as a world layer behind every sprite.
 * Hosts apply transform (scale) and would otherwise stack their overflowing
 * pads above neighbors — e.g. the warehouse pad over the apple canopy.
 */

import IsoTilePlatform from "@/components/IsoTilePlatform";
import {
  FIELD_ISO_TILE_OBJECT_IDS,
  isoObjectAnchor,
  type FieldIsoTileObjectId,
} from "@/lib/isoTilePlatform";
import type { EnergyOutlineTone } from "@/lib/objectEnergyCloud";
import type { CSSProperties } from "react";

export default function FieldIsoTileLayer({
  hiddenIds = [],
  revealIds = [],
  highlightIds = [],
  stillHighlightIds = [],
  energyTones,
  revealStyle,
  revealStyles,
}: {
  hiddenIds?: readonly string[];
  revealIds?: readonly string[];
  /** Pads whose stone edge gets the tutorial outline. */
  highlightIds?: readonly string[];
  /** Same outline, opacity only, for the building whose rocket is waiting. */
  stillHighlightIds?: readonly string[];
  /** Stored-energy stroke. Omitted while Max's tutorial owns the field. */
  energyTones?: Partial<
    Record<FieldIsoTileObjectId, EnergyOutlineTone | null>
  >;
  revealStyle?: CSSProperties;
  revealStyles?: Partial<Record<string, CSSProperties>>;
}) {
  const hidden = new Set(hiddenIds);
  const reveal = new Set(revealIds);
  const highlight = new Set(highlightIds);
  const still = new Set(stillHighlightIds);
  return (
    <div className="iso-tile-layer" data-iso-tile-layer="true" aria-hidden="true">
      {FIELD_ISO_TILE_OBJECT_IDS.map((id) => {
        if (hidden.has(id)) return null;
        const box = isoObjectAnchor(id);
        if (!box) return null;
        const revealed = reveal.has(id);
        return (
          <div
            key={id}
            className="iso-tile-seat"
            data-iso-tile-seat={id}
            style={{
              left: `calc(var(--field-world-${id}-x) - var(--field-camera-x))`,
              bottom: `calc(var(--field-iso-${id}-bottom) + var(--field-world-y-shift))`,
              width: box.boxW,
              ...(revealed ? (revealStyles?.[id] ?? revealStyle) : null),
            }}
          >
            <IsoTilePlatform
              objectId={id}
              highlight={highlight.has(id)}
              stillHighlight={still.has(id)}
              energyTone={energyTones?.[id] ?? null}
            />
          </div>
        );
      })}
    </div>
  );
}
