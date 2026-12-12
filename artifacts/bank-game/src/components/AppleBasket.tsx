/**
 * Warehouse prop on the play field (left of the tree).
 * Art → warehouse field (one fertilizer root, like Dvorishche → Metelka).
 * Field raster on the play field.
 */

import type { CSSProperties, ReactNode } from "react";
import warehouseFieldUrl from "@/assets/warehouse-field.webp";

export const WAREHOUSE_FIELD_BOOT_URL = warehouseFieldUrl;
import FieldObjectCapital from "@/components/v2/FieldObjectCapital";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";
import { tileCenterInBox } from "@/lib/isoTilePlatform";
import { warehouseFieldArtImageStyle } from "@/lib/warehouseFieldArt";
import {
  clampWarehouseStage,
  type V3WarehouseStage,
} from "@/lib/warehouse";

type Props = {
  /** After tutorial: open the warehouse field (fertilizer root + activity). */
  onWarehouseClick?: () => void;
  /** Optional reward popup (+N ябл) anchored above the warehouse. */
  popup?: ReactNode;
  /** Fertilizer fall / other overlays anchored to the warehouse, not the tree. */
  overlay?: ReactNode;
  /** Warehouse activity income coin — on the roof, not the tree canopy. */
  coin?: ReactNode;
  /** Pulse while a Care apple is being dragged (same language as activity cards). */
  dropHighlight?: boolean;
  /** Warehouse capital (K_storage) on the field icon. */
  capital?: number;
  /** Plant step: the warehouse is not built yet. */
  plotLocked?: boolean;
  /** Opacity fade used when the warehouse replaces its stub. */
  hostStyle?: CSSProperties;
  /** Visual stage I–V from capacity. Same slot size for every stage. */
  stage?: number;
};

function WarehouseFieldArt({
  dropHighlight,
  stage,
}: {
  dropHighlight: boolean;
  stage: V3WarehouseStage;
}) {
  return (
    <span
      className={`apple-basket-art-wrap${
        dropHighlight ? " apple-basket-art-wrap--drop-target" : ""
      }`}
      data-apple-basket-drop-target={dropHighlight ? "true" : undefined}
      data-warehouse-stage={stage}
      aria-hidden="true"
    >
      <img
        className="warehouse-field-art"
        data-field-boot-art=""
        src={WAREHOUSE_FIELD_BOOT_URL}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={warehouseFieldArtImageStyle(
          tileCenterInBox("warehouse") ?? undefined,
        )}
      />
    </span>
  );
}

export default function AppleBasket({
  onWarehouseClick,
  popup,
  overlay,
  coin,
  dropHighlight = false,
  capital,
  stage = 1,
  plotLocked = false,
  hostStyle,
}: Props) {
  if (plotLocked) return null;
  const warehouseClickable = typeof onWarehouseClick === "function";
  const visualStage = clampWarehouseStage(stage);

  return (
    <div
      className="apple-basket-host"
      data-apple-basket-host="true"
      style={hostStyle}
      {...fieldIsoHostAttrs("warehouse")}
    >
      <IsoAnchorMarker objectId="warehouse" />
      {overlay}
      {popup}
      {coin ? (
        <div className="apple-basket-coin-slot" data-apple-basket-coin-slot="true">
          {coin}
        </div>
      ) : null}
      <div
        className={`apple-basket${dropHighlight ? " apple-basket--receiving" : ""}`}
      >
        {warehouseClickable ? (
          <button
            type="button"
            className="apple-basket-art-btn"
            data-apple-basket="true"
            aria-label="Склад"
            onClick={dropHighlight ? undefined : onWarehouseClick}
          >
            <WarehouseFieldArt dropHighlight={dropHighlight} stage={visualStage} />
            {capital != null ? <FieldObjectCapital amount={capital} /> : null}
          </button>
        ) : (
          <span
            className="apple-basket-art-btn"
            data-apple-basket="true"
            aria-hidden="true"
          >
            <WarehouseFieldArt dropHighlight={dropHighlight} stage={visualStage} />
            {capital != null ? <FieldObjectCapital amount={capital} /> : null}
          </span>
        )}
      </div>
    </div>
  );
}
