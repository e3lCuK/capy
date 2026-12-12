/**
 * Factory prop on the play field (right of the tree, left of the yard).
 * Click enters watering view — same pattern as Dvorishche → Metelka.
 * Field art: isometric raster.
 */

import type { CSSProperties, ReactNode } from "react";
import factoryFieldUrl from "@/assets/factory-field.webp";

export const FACTORY_FIELD_BOOT_URL = factoryFieldUrl;
import FieldObjectCapital from "@/components/v2/FieldObjectCapital";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { factoryFieldArtImageStyle } from "@/lib/factoryFieldArt";
import { tileCenterInBox } from "@/lib/isoTilePlatform";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";
import { clampFactoryStage } from "@/lib/juiceProduction";

type Props = {
  onClick?: () => void;
  /** Factory capital (K_juice) on the field icon. */
  capital?: number;
  /** Water fall overlay — anchored to the mill, not the tree. */
  overlay?: ReactNode;
  /** Income coin and juice carton after the factory activity. */
  coin?: ReactNode;
  /** Visual stage I–V from lifetime produced juice. */
  stage?: number;
  /** Plant step: the mill is not built yet. */
  plotLocked?: boolean;
  /** Fade in after the tutorial build click. */
  hostStyle?: CSSProperties;
};

function FactoryFieldArt({
  stage,
  capital,
}: {
  stage: number;
  capital?: number;
}) {
  const visual = clampFactoryStage(stage);
  return (
    <span className="factory-art-wrap" data-factory-stage={visual} aria-hidden="true">
      <img
        className="factory-field-art"
        data-field-boot-art=""
        src={FACTORY_FIELD_BOOT_URL}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={factoryFieldArtImageStyle(tileCenterInBox("factory") ?? undefined)}
      />
      {capital != null ? <FieldObjectCapital amount={capital} /> : null}
    </span>
  );
}

export default function Factory({
  onClick,
  capital,
  overlay,
  coin,
  stage = 1,
  plotLocked = false,
  hostStyle,
}: Props) {
  if (plotLocked) return null;
  const clickable = typeof onClick === "function";
  const visualStage = clampFactoryStage(stage);

  return (
    <div
      className="factory-host"
      data-factory-host="true"
      style={hostStyle}
      {...fieldIsoHostAttrs("factory")}
    >
      <IsoAnchorMarker objectId="factory" />
      {overlay}
      {coin ? (
        <div className="factory-coin-slot" data-factory-coin-slot="true">
          {coin}
        </div>
      ) : null}
      <button
        type="button"
        className="factory"
        data-factory="true"
        aria-label="Завод"
        disabled={!clickable}
        onClick={clickable ? onClick : undefined}
      >
        <FactoryFieldArt stage={visualStage} capital={capital} />
      </button>
    </div>
  );
}
