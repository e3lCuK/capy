/**
 * Warehouse prop on the play field (left of the tree).
 * Art → warehouse field (one fertilizer root, like Dvorishche → Metelka).
 * Field raster on the play field; help modal still uses SVG stages.
 */

import type { CSSProperties, ReactNode } from "react";
import warehouseFieldUrl from "@/assets/warehouse-field.webp";

export const WAREHOUSE_FIELD_BOOT_URL = warehouseFieldUrl;
import FieldObjectCapital from "@/components/v2/FieldObjectCapital";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";
import { tileCenterInBox } from "@/lib/isoTilePlatform";
import {
  WAREHOUSE_FIELD_RASTER_READY,
  warehouseFieldArtImageStyle,
} from "@/lib/warehouseFieldArt";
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

const WALL = "#d7c9a8";
const WALL_DEEP = "#b6a686";
const ROOF = "#4d6380";
const ROOF_DEEP = "#354860";
const GARAGE = "#7a5130";
const EDGE = "#5c3a1a";
const EDGE_W = 1.1;

function WarehouseStageExtra({ stage }: { stage: V3WarehouseStage }) {
  if (stage < 2) return null;
  return (
    <>
      {stage >= 2 ? (
        <path
          d="M11.2 17 H28.8"
          fill="none"
          stroke={EDGE}
          strokeWidth="1.05"
          strokeLinecap="round"
        />
      ) : null}
      {stage >= 3 ? (
        <path
          d="M5.4 28 L9 24.2 L9 48 L5.4 48 Z"
          fill={WALL}
          stroke={EDGE}
          strokeWidth={EDGE_W}
          strokeLinejoin="round"
        />
      ) : null}
      {stage >= 3 ? (
        <path d="M7.6 28 L9 24.2 L9 48 L7.6 48 Z" fill={WALL_DEEP} />
      ) : null}
      {stage >= 4 ? (
        <path
          d="M27.6 17 L27.6 8.4 L31.4 8.4 L31.4 17 Z"
          fill={WALL}
          stroke={EDGE}
          strokeWidth={EDGE_W}
          strokeLinejoin="round"
        />
      ) : null}
      {stage >= 4 ? (
        <path d="M30 8.4 L31.4 8.4 L31.4 17 L30 17 Z" fill={WALL_DEEP} />
      ) : null}
      {stage >= 5 ? (
        <path
          d="M9 48 L5.2 50.6 L34.8 50.6 L31 48"
          fill={GARAGE}
          stroke={EDGE}
          strokeWidth={EDGE_W}
          strokeLinejoin="round"
        />
      ) : null}
      {stage >= 5 ? (
        <path
          d="M20 4 L20 1.6"
          fill="none"
          stroke={EDGE}
          strokeWidth="1.05"
          strokeLinecap="round"
        />
      ) : null}
    </>
  );
}

export function WarehouseStageArt({ stage }: { stage: number }) {
  const visual = clampWarehouseStage(stage);
  return (
    <span
      className="apple-basket-art-wrap"
      data-warehouse-stage={visual}
      aria-hidden="true"
    >
      <WarehouseSvg stage={visual} />
    </span>
  );
}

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
      {WAREHOUSE_FIELD_RASTER_READY ? (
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
      ) : (
        <WarehouseSvg stage={stage} />
      )}
    </span>
  );
}

function WarehouseSvg({ stage }: { stage: V3WarehouseStage }) {
  return (
      <svg
        className="apple-basket-art"
        viewBox="0 0 40 52"
        width="40"
        height="52"
      >
        {/*
          Same paint language as the factory mill: flat fills, thin uniform
          stroke. Compact tower hall — gable roof and a garage door. No windows.
          Stage extras stay inside this box so I→V does not jump size or slot.
        */}

        {/* Hall */}
        <path
          d="M9 17 L31 17 L31 48 L9 48 Z"
          fill={WALL}
          stroke={EDGE}
          strokeWidth={EDGE_W}
          strokeLinejoin="round"
        />
        <path
          d="M27.4 17 L31 17 L31 48 L27.4 48 Z"
          fill={WALL_DEEP}
        />

        {/* Steep gable roof */}
        <path
          d="M9 17 L20 4 L31 17 Z"
          fill={ROOF}
          stroke={EDGE}
          strokeWidth={EDGE_W}
          strokeLinejoin="round"
        />
        <path
          d="M20 4 L31 17 L27.6 17 L20 7.2 Z"
          fill={ROOF_DEEP}
        />

        <WarehouseStageExtra stage={stage} />

        {/* Garage */}
        <rect
          x="12.2"
          y="30.6"
          width="15.6"
          height="17.4"
          rx="0.8"
          fill={GARAGE}
          stroke={EDGE}
          strokeWidth={EDGE_W}
        />
        <path
          d="M13.8 36.4 H26.2"
          fill="none"
          stroke={EDGE}
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        <path
          d="M13.8 42.6 H26.2"
          fill="none"
          stroke={EDGE}
          strokeWidth="1.05"
          strokeLinecap="round"
        />
      </svg>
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
