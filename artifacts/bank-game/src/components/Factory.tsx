/**
 * Factory prop on the play field (right of the tree, left of the yard).
 * Click enters watering view — same pattern as Dvorishche → Metelka.
 * Field art: isometric raster. Help modal still uses five stage SVGs.
 */

import type { CSSProperties, ReactNode } from "react";
import factoryFieldUrl from "@/assets/factory-field.webp";

export const FACTORY_FIELD_BOOT_URL = factoryFieldUrl;
import FieldObjectCapital from "@/components/v2/FieldObjectCapital";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { factoryFieldArtImageStyle } from "@/lib/factoryFieldArt";
import { tileCenterInBox } from "@/lib/isoTilePlatform";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";
import {
  clampFactoryStage,
  type V3FactoryStage,
} from "@/lib/juiceProduction";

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

const BRICK = "#c45c32";
const BRICK_DEEP = "#8b3a1a";
const WINDOW = "#ffc107";
const EDGE = "#5c3a1a";
const EDGE_W = 1.1;
const TANK = "#4d6380";
const TANK_DEEP = "#354860";
const VAT = "#7a5130";

function Window({ x, y }: { x: number; y: number }) {
  return (
    <rect
      x={x}
      y={y}
      width="5.4"
      height="5.4"
      rx="0.6"
      fill={WINDOW}
      stroke={EDGE}
      strokeWidth="1.05"
    />
  );
}

function FactoryStageI() {
  return (
    <>
      {/*
        Same paint language as field bushes / basket:
        flat fills, thin uniform stroke on each piece.
        Silhouette from the sawtooth-mill icon: two roof teeth,
        six yellow windows, tapered chimney on the right.
      */}
      <path
        d="M5 22 L39 22 L39 41 L5 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      {/* Sawtooth roof — two teeth: vertical face, slope down-right */}
      <path
        d="M5 22 L5 9.2 L21.6 22 L21.6 9.2 L38.2 22 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M5.4 9.6 L21.6 22 L18.6 22 L5.4 11.4 Z" fill={BRICK_DEEP} />
      <path d="M21.8 9.6 L38.2 22 L35.2 22 L21.8 11.4 Z" fill={BRICK_DEEP} />
      <path
        d="M39 41 L39 5.2 L47.2 5.2 L51.4 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M47.2 5.2 L51.4 41 L48.8 41 L45.8 5.2 Z" fill={BRICK_DEEP} />
      <path d="M35.6 22 L39 22 L39 41 L35.6 41 Z" fill={BRICK_DEEP} />
      {/* Windows — 2×3 golden squares */}
      {[
        [9.2, 25.2],
        [17.6, 25.2],
        [26, 25.2],
        [9.2, 32.6],
        [17.6, 32.6],
        [26, 32.6],
      ].map(([x, y]) => (
        <Window key={`${x}-${y}`} x={x} y={y} />
      ))}
    </>
  );
}

function FactoryStageII() {
  return (
    <>
      <path
        d="M3.4 22 L37.4 22 L37.4 41 L3.4 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path
        d="M3.4 22 L3.4 10.4 L14.6 22 L14.6 10.4 L25.8 22 L25.8 10.4 L37 22 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M3.8 10.8 L14.6 22 L12 22 L3.8 12.4 Z" fill={BRICK_DEEP} />
      <path d="M15 10.8 L25.8 22 L23.2 22 L15 12.4 Z" fill={BRICK_DEEP} />
      <path d="M26.2 10.8 L37 22 L34.4 22 L26.2 12.4 Z" fill={BRICK_DEEP} />
      <path
        d="M37.4 41 L37.4 4.8 L45.6 4.8 L50 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M45.6 4.8 L50 41 L47.4 41 L44.2 4.8 Z" fill={BRICK_DEEP} />
      <path d="M33.8 22 L37.4 22 L37.4 41 L33.8 41 Z" fill={BRICK_DEEP} />
      {[
        [7.2, 25.2],
        [16.4, 25.2],
        [25.4, 25.2],
        [7.2, 32.6],
        [16.4, 32.6],
        [25.4, 32.6],
      ].map(([x, y]) => (
        <Window key={`${x}-${y}`} x={x} y={y} />
      ))}
    </>
  );
}

function FactoryStageIII() {
  return (
    <>
      <path
        d="M12.2 22 L39 22 L39 41 L12.2 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path
        d="M12.2 22 L12.2 9.2 L25.4 22 L25.4 9.2 L38.4 22 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M12.6 9.6 L25.4 22 L22.6 22 L12.6 11.4 Z" fill={BRICK_DEEP} />
      <path d="M25.8 9.6 L38.4 22 L35.6 22 L25.8 11.4 Z" fill={BRICK_DEEP} />
      <path
        d="M39 41 L39 3.6 L47.4 3.6 L51.6 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M47.4 3.6 L51.6 41 L49 41 L45.8 3.6 Z" fill={BRICK_DEEP} />
      <path
        d="M3.2 28 L12.2 28 L12.2 41 L3.2 41 Z"
        fill={TANK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M9.6 28 L12.2 28 L12.2 41 L9.6 41 Z" fill={TANK_DEEP} />
      <path
        d="M4.4 24.2 H11"
        fill="none"
        stroke={EDGE}
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path d="M35.6 22 L39 22 L39 41 L35.6 41 Z" fill={BRICK_DEEP} />
      {[
        [15.4, 25.2],
        [24.4, 25.2],
        [15.4, 32.6],
        [24.4, 32.6],
      ].map(([x, y]) => (
        <Window key={`${x}-${y}`} x={x} y={y} />
      ))}
    </>
  );
}

function FactoryStageIV() {
  return (
    <>
      <path
        d="M8.4 20 L36.6 20 L36.6 41 L8.4 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path
        d="M8.4 20 L8.4 8 L22.4 20 L22.4 8 L36.2 20 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M8.8 8.4 L22.4 20 L19.6 20 L8.8 10.2 Z" fill={BRICK_DEEP} />
      <path d="M22.8 8.4 L36.2 20 L33.4 20 L22.8 10.2 Z" fill={BRICK_DEEP} />
      <path
        d="M36.6 41 L36.6 2.4 L45.2 2.4 L50.2 41 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M45.2 2.4 L50.2 41 L47.6 41 L43.6 2.4 Z" fill={BRICK_DEEP} />
      <path
        d="M2.8 26.4 L8.4 26.4 L8.4 41 L2.8 41 Z"
        fill={TANK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M6.4 26.4 L8.4 26.4 L8.4 41 L6.4 41 Z" fill={TANK_DEEP} />
      <path
        d="M36.6 18.4 H41.6"
        fill="none"
        stroke={EDGE}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M41.6 18.4 V12.2"
        fill="none"
        stroke={EDGE}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M33.2 20 L36.6 20 L36.6 41 L33.2 41 Z" fill={BRICK_DEEP} />
      {[
        [11.6, 23.6],
        [20.4, 23.6],
        [11.6, 31.4],
        [20.4, 31.4],
      ].map(([x, y]) => (
        <Window key={`${x}-${y}`} x={x} y={y} />
      ))}
    </>
  );
}

function FactoryStageV() {
  return (
    <>
      <path
        d="M8.2 19.2 L35.8 19.2 L35.8 39.2 L8.2 39.2 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path
        d="M8.2 19.2 L8.2 7.2 L22 19.2 L22 7.2 L35.6 19.2 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M8.6 7.6 L22 19.2 L19.2 19.2 L8.6 9.4 Z" fill={BRICK_DEEP} />
      <path d="M22.4 7.6 L35.6 19.2 L32.8 19.2 L22.4 9.4 Z" fill={BRICK_DEEP} />
      <path
        d="M35.8 39.2 L35.8 1.6 L44.8 1.6 L50.4 39.2 Z"
        fill={BRICK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M44.8 1.6 L50.4 39.2 L47.6 39.2 L43.2 1.6 Z" fill={BRICK_DEEP} />
      <path
        d="M2.6 25.6 L8.2 25.6 L8.2 39.2 L2.6 39.2 Z"
        fill={TANK}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path d="M6.2 25.6 L8.2 25.6 L8.2 39.2 L6.2 39.2 Z" fill={TANK_DEEP} />
      <path
        d="M6.8 39.2 L3.2 45.4 L46.8 45.4 L43.6 39.2 Z"
        fill={VAT}
        stroke={EDGE}
        strokeWidth={EDGE_W}
        strokeLinejoin="round"
      />
      <path
        d="M35.8 17.2 H41.2"
        fill="none"
        stroke={EDGE}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M41.2 17.2 V10.4"
        fill="none"
        stroke={EDGE}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M32.4 19.2 L35.8 19.2 L35.8 39.2 L32.4 39.2 Z" fill={BRICK_DEEP} />
      {[
        [11.4, 22.8],
        [20.2, 22.8],
        [11.4, 30.4],
        [20.2, 30.4],
      ].map(([x, y]) => (
        <Window key={`${x}-${y}`} x={x} y={y} />
      ))}
    </>
  );
}

function FactoryStageDrawing({ stage }: { stage: V3FactoryStage }) {
  if (stage === 2) return <FactoryStageII />;
  if (stage === 3) return <FactoryStageIII />;
  if (stage === 4) return <FactoryStageIV />;
  if (stage === 5) return <FactoryStageV />;
  return <FactoryStageI />;
}

export function FactoryStageArt({
  stage,
  capital,
}: {
  stage: number;
  capital?: number;
}) {
  const visual = clampFactoryStage(stage);
  return (
    <span className="factory-art-wrap" data-factory-stage={visual} aria-hidden="true">
      <svg className="factory-art" viewBox="0 0 56 48" width="56" height="48">
        <FactoryStageDrawing stage={visual} />
      </svg>
      {capital != null ? <FieldObjectCapital amount={capital} /> : null}
    </span>
  );
}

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
