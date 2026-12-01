/**
 * Yard prop on the play field (left of the right bush).
 * Click enters excess view. Same paint language as the basket / bushes / chest.
 * Field raster on the play field.
 */

import type { CSSProperties, ReactNode } from "react";
import dvorishcheFieldUrl from "@/assets/dvorishche-field.webp";

export const DVORISHCHE_FIELD_BOOT_URL = dvorishcheFieldUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import {
  DVORISHCHE_FIELD_RASTER_READY,
  dvorishcheFieldArtImageStyle,
} from "@/lib/dvorishcheFieldArt";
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

const WOOD = "#8b623e";
const WOOD_FACE = "#a67845";
const EDGE = "#5c3a1a";
const EDGE_W = 1.1;
/** Grey flask fill / rim — same stone as excess hourglass. */
const STRAW = "#8a847c";
const STRAW_DEEP = "#6b6560";
const STONE = "#a8a29e";
const STONE_DEEP = "#78716c";

function DvorishcheFieldArt() {
  return (
    <span className="dvorishche-art-wrap" aria-hidden="true">
      {DVORISHCHE_FIELD_RASTER_READY ? (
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
      ) : (
        <DvorishcheSvg />
      )}
    </span>
  );
}

function DvorishcheSvg() {
  return (
        <svg
          className="dvorishche-art"
          viewBox="0 0 56 48"
          width="56"
          height="48"
        >
          {/*
            Same paint language as field bushes / basket:
            flat fills, thin uniform stroke on each piece.
          */}

          {/* Yard cobbles — ground of the enclosure */}
          <ellipse
            cx="18"
            cy="41.2"
            rx="6.2"
            ry="2.3"
            fill={STONE}
            stroke={EDGE}
            strokeWidth="1.05"
          />
          <ellipse
            cx="28"
            cy="42"
            rx="5.6"
            ry="2.15"
            fill={STONE_DEEP}
            stroke={EDGE}
            strokeWidth="1.05"
          />
          <ellipse
            cx="38.5"
            cy="41.1"
            rx="6"
            ry="2.25"
            fill={STONE}
            stroke={EDGE}
            strokeWidth="1.05"
          />

          {/* Back rail */}
          <path
            d="M11 24.5 L45 24.5 L44.2 28.2 L11.8 28.2 Z"
            fill={WOOD_FACE}
            stroke={EDGE}
            strokeWidth={EDGE_W}
            strokeLinejoin="round"
          />

          {/* Posts — rustic palisade, slightly uneven tops */}
          <path
            d="M9.5 18.5
               Q12 17.2 14.8 18.5
               L15.2 40.2
               Q12.2 42.2 9.2 40.2 Z"
            fill={WOOD}
            stroke={EDGE}
            strokeWidth={EDGE_W}
            strokeLinejoin="round"
          />
          <path
            d="M25.2 16.8
               Q28 15.4 30.8 16.8
               L31.2 40.4
               Q28.1 42.4 25 40.4 Z"
            fill={WOOD}
            stroke={EDGE}
            strokeWidth={EDGE_W}
            strokeLinejoin="round"
          />
          <path
            d="M41 18.2
               Q43.6 17 46.4 18.2
               L46.8 40.2
               Q43.8 42.2 40.8 40.2 Z"
            fill={WOOD}
            stroke={EDGE}
            strokeWidth={EDGE_W}
            strokeLinejoin="round"
          />

          {/* Front rail */}
          <path
            d="M11.2 32.4 L44.8 32.4 L44.2 36 L11.8 36 Z"
            fill={WOOD_FACE}
            stroke={EDGE}
            strokeWidth={EDGE_W}
            strokeLinejoin="round"
          />

          {/* Broom handle — planted in the yard */}
          <path
            d="M30.4 16.5 L33.6 39.4 L36 38.8 L32.7 15.9 Z"
            fill={WOOD}
            stroke={EDGE}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />

          {/* Bristles — three lobes, same language as bush / basket apples */}
          <ellipse
            cx="26.2"
            cy="13.4"
            rx="6.2"
            ry="7.1"
            fill={STRAW}
            stroke={EDGE}
            strokeWidth="1.05"
            transform="rotate(-22 26.2 13.4)"
          />
          <ellipse
            cx="35.6"
            cy="12.6"
            rx="5.8"
            ry="6.6"
            fill={STRAW_DEEP}
            stroke={EDGE}
            strokeWidth="1.05"
            transform="rotate(18 35.6 12.6)"
          />
          <ellipse
            cx="31"
            cy="14.8"
            rx="5"
            ry="5.8"
            fill={STRAW}
            stroke={EDGE}
            strokeWidth="1.05"
          />

          {/* Twine */}
          <path
            d="M28.4 19.2 Q31.2 20.4 34.2 19
               Q31.2 21.6 28.4 19.2Z"
            fill={WOOD_FACE}
            stroke={EDGE}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
        </svg>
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
