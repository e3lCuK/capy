/**
 * Yard prop on the play field (left of the right bush).
 * Click enters excess view. Same paint language as the basket / bushes / chest.
 * Field raster on the play field.
 */

import type { CSSProperties, ReactNode } from "react";
import dvorishcheFieldUrl from "@/assets/dvorishche-field.webp";

export const DVORISHCHE_FIELD_BOOT_URL = dvorishcheFieldUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { dvorishcheFieldArtImageStyle } from "@/lib/dvorishcheFieldArt";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";
import { tileCenterInBox } from "@/lib/isoTilePlatform";

type Props = {
  onClick?: () => void;
  /** Metelka reward coin — top-left of the icon. */
  coin?: ReactNode;
  /** Plant step: the yard is not built yet. */
  plotLocked?: boolean;
  /** Fade in on the tutorial build click. */
  hostStyle?: CSSProperties;
};

function DvorishcheFieldArt() {
  return (
    <span className="dvorishche-art-wrap" aria-hidden="true">
      <img
        className="dvorishche-field-art"
        data-field-boot-art=""
        src={DVORISHCHE_FIELD_BOOT_URL}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={dvorishcheFieldArtImageStyle(
          tileCenterInBox("dvorishche") ?? undefined,
        )}
      />
    </span>
  );
}

export default function Dvorishche({
  onClick,
  coin,
  plotLocked = false,
  hostStyle,
}: Props) {
  if (plotLocked) return null;
  const clickable = typeof onClick === "function";

  return (
    <div
      className="dvorishche-host"
      data-dvorishche-host="true"
      style={hostStyle}
      {...fieldIsoHostAttrs("dvorishche")}
    >
      <IsoAnchorMarker objectId="dvorishche" />
      {coin ? (
        <div className="dvorishche-coin-slot" data-dvorishche-coin-slot="true">
          {coin}
        </div>
      ) : null}
      <button
        type="button"
        className="dvorishche"
        data-dvorishche="true"
        aria-label="Дворище"
        disabled={!clickable}
        onClick={clickable ? onClick : undefined}
      >
        <DvorishcheFieldArt />
      </button>
    </div>
  );
}
