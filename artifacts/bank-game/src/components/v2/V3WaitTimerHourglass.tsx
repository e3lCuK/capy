/**
 * Economy v3 wait-timer — standalone flask (not the capital ₽ button).
 *
 * Sequential fill still drives the chest capital bulb via CSS vars
 * (see splitV3HourglassProgress). This SVG paints the full glass.
 */

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";
import {
  segmentFillPct,
  splitV3HourglassProgress,
  v3HourglassLidCutY,
  V3_HG_VIEW_H,
} from "@/lib/v3HourglassProgress";

/**
 * Glass silhouette in 80×140. Wooden plates + pillars sit in the outer
 * frame viewBox (see V3_HOURGLASS_FRAME_VIEW) around this path.
 */
export const V3_HOURGLASS_OUTER_PATH =
  "M6 5 C2 5 2 22 8 42 C14 58 28 66 33 70 C28 74 14 82 8 98 C2 118 2 135 6 135 L74 135 C78 135 78 118 72 98 C66 82 52 74 47 70 C52 66 66 58 72 42 C78 22 78 5 74 5 Z";

export const V3_HOURGLASS_GLASS_PATH = V3_HOURGLASS_OUTER_PATH;

export const V3_HOURGLASS_VIEW = { width: 80, height: V3_HG_VIEW_H } as const;

/** Full painted flask including chest-wood plates and side posts (upright art). */
export const V3_HOURGLASS_FRAME_VIEW = { width: 100, height: 168 } as const;
export const V3_HOURGLASS_GLASS_OFFSET = { x: 10, y: 14 } as const;
/** Laid on its side (clockwise 90°): timer left, energy right. */
export const V3_HOURGLASS_LAID_VIEW = {
  width: V3_HOURGLASS_FRAME_VIEW.height,
  height: V3_HOURGLASS_FRAME_VIEW.width,
} as const;
export const V3_HOURGLASS_LAID_TRANSFORM = `translate(${V3_HOURGLASS_LAID_VIEW.width} 0) rotate(90)`;
/** Left edge of the glass in the laid viewBox (timer bulb). Fill grows +X. */
export const V3_HOURGLASS_LAID_GLASS_LEFT =
  V3_HOURGLASS_LAID_VIEW.width -
  (V3_HOURGLASS_GLASS_OFFSET.y + V3_HOURGLASS_VIEW.height);

/** Same wood as V2CapitalChest (crate / basket language). */
const WOOD = "#8b623e";
const WOOD_BAND = "#5c3a1a";
const WOOD_EDGE = "#5c3a1a";
const WOOD_STROKE = 1.1;

const PLATE_X = 6;
const PLATE_W = 88;
const PLATE_H = 14;
/** Overlap the glass tips so the laid flask sits inside the end caps. */
const PLATE_TOP_Y = V3_HOURGLASS_GLASS_OFFSET.y + 2;
const PLATE_BOT_Y =
  V3_HOURGLASS_GLASS_OFFSET.y + 135 - PLATE_H + 4;
const PLATE_STRIPE_H = 3.2;

/**
 * Capital face = bottom half of the lower bulb (the base), not the neck half.
 * Cut at mid-lower-bulb (y≈103); same side/base curves as the hourglass.
 * viewBox origin at (0,100) so the path stays in hourglass coordinates.
 */
export const V3_HOURGLASS_CAPITAL_BULB_PATH =
  "M8 103 C2 118 2 135 6 135 L74 135 C78 135 78 118 72 103 Z";

export const V3_HOURGLASS_CAPITAL_BULB_VIEW = {
  x: 0,
  y: 100,
  width: 80,
  height: 38,
} as const;

/** Default cut for sequential capital-bulb / flask fill split. */
export const V3_HOURGLASS_DEFAULT_LID_CUT_Y = v3HourglassLidCutY(
  (112 * 40) / 140,
  112,
);

function WoodPlate({
  y,
  which,
}: {
  y: number;
  which: "plate-top" | "plate-bottom";
}) {
  const stripeY = y + (PLATE_H - PLATE_STRIPE_H) / 2;
  const stripeX = PLATE_X + 10;
  const stripeW = PLATE_W - 20;
  return (
    <g data-hourglass-wood={which}>
      <rect
        x={PLATE_X}
        y={y}
        width={PLATE_W}
        height={PLATE_H}
        rx={1.2}
        fill={WOOD}
        stroke={WOOD_EDGE}
        strokeWidth={WOOD_STROKE}
        vectorEffect="non-scaling-stroke"
      />
      {/*
        Upright = thin bar along +X; after clockwise 90° this is a
        vertical stripe on the left/right cap (chest-edge brown).
      */}
      <rect
        data-hourglass-wood="plate-stripe"
        x={stripeX}
        y={stripeY}
        width={stripeW}
        height={PLATE_STRIPE_H}
        rx={0.4}
        fill={WOOD_EDGE}
      />
    </g>
  );
}

const PILLAR_W = 8;
const PILLAR_X_LEFT = 7.5;
const PILLAR_X_RIGHT = 84.5;
/**
 * Both edges of each rail follow the glass neck, offset by PILLAR_W,
 * so the stick stays one width and pinches inside and outside.
 */
const PILLAR_NOTCH = 12;
const GLASS_BULB_X = 8;
const GLASS_WAIST_X = 33;
const GLASS_PINCH = GLASS_WAIST_X - GLASS_BULB_X;

function woodYFromGlass(glassY: number): number {
  return V3_HOURGLASS_GLASS_OFFSET.y + glassY;
}

function woodXFromGlass(
  glassX: number,
  xBase: number,
  inward: number,
  notch: number,
): number {
  const t = (glassX - GLASS_BULB_X) / GLASS_PINCH;
  return Math.round((xBase + inward * t * notch) * 100) / 100;
}

/** Glass-neck cubics, X-scaled. `down` = bulb→waist→bulb; `up` reverses. */
function woodNeckCubics(
  xBase: number,
  inward: number,
  notch: number,
  dir: "down" | "up",
): [string, string] {
  const x = (gx: number) => woodXFromGlass(gx, xBase, inward, notch);
  const y = woodYFromGlass;
  if (dir === "down") {
    return [
      `C ${x(14)} ${y(58)} ${x(28)} ${y(66)} ${x(33)} ${y(70)}`,
      `C ${x(28)} ${y(74)} ${x(14)} ${y(82)} ${x(8)} ${y(98)}`,
    ];
  }
  return [
    `C ${x(14)} ${y(82)} ${x(28)} ${y(74)} ${x(33)} ${y(70)}`,
    `C ${x(28)} ${y(66)} ${x(14)} ${y(58)} ${x(8)} ${y(42)}`,
  ];
}

function woodPillarPath(side: "left" | "right", y: number, height: number): string {
  const y1 = y + height;
  const xOuter = side === "left" ? PILLAR_X_LEFT : PILLAR_X_RIGHT + PILLAR_W;
  const xInner = side === "left" ? PILLAR_X_LEFT + PILLAR_W : PILLAR_X_RIGHT;
  const inward = side === "left" ? 1 : -1;
  const yNeck0 = woodYFromGlass(42);
  const yNeck1 = woodYFromGlass(98);
  const [innerUpper, innerLower] = woodNeckCubics(
    xInner,
    inward,
    PILLAR_NOTCH,
    "down",
  );
  const [outerLower, outerUpper] = woodNeckCubics(
    xOuter,
    inward,
    PILLAR_NOTCH,
    "up",
  );
  return [
    `M ${xOuter} ${y}`,
    `L ${xInner} ${y}`,
    `L ${xInner} ${yNeck0}`,
    innerUpper,
    innerLower,
    `L ${xInner} ${y1}`,
    `L ${xOuter} ${y1}`,
    `L ${xOuter} ${yNeck1}`,
    outerLower,
    outerUpper,
    "Z",
  ].join(" ");
}

function woodPillarGrain(side: "left" | "right", y: number, height: number): string {
  const y0 = y + 10;
  const y1 = y + height - 10;
  const x = side === "left" ? PILLAR_X_LEFT + PILLAR_W / 2 : PILLAR_X_RIGHT + PILLAR_W / 2;
  const inward = side === "left" ? 1 : -1;
  const yNeck0 = Math.max(y0, woodYFromGlass(42));
  const [cUpper, cLower] = woodNeckCubics(x, inward, PILLAR_NOTCH, "down");
  return [
    `M ${x} ${y0}`,
    `L ${x} ${yNeck0}`,
    cUpper,
    cLower,
    `L ${x} ${y1}`,
  ].join(" ");
}

function HourglassWoodFrame({ layer }: { layer: "back" | "front" }) {
  if (layer === "front") {
    return (
      <g data-hourglass-wood="plates">
        <WoodPlate y={PLATE_TOP_Y} which="plate-top" />
        <WoodPlate y={PLATE_BOT_Y} which="plate-bottom" />
      </g>
    );
  }

  const pillarY = PLATE_TOP_Y + 5;
  const pillarH = PLATE_BOT_Y + PLATE_H - pillarY - 5;
  return (
    <g data-v3-hourglass-wood="true" aria-hidden="true">
      <path
        data-hourglass-wood="pillar-left"
        d={woodPillarPath("left", pillarY, pillarH)}
        fill={WOOD}
        stroke={WOOD_EDGE}
        strokeWidth={WOOD_STROKE}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        data-hourglass-wood="pillar-right"
        d={woodPillarPath("right", pillarY, pillarH)}
        fill={WOOD}
        stroke={WOOD_EDGE}
        strokeWidth={WOOD_STROKE}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <g
        stroke={WOOD_BAND}
        strokeWidth="1.05"
        fill="none"
        strokeLinecap="round"
        opacity="0.55"
        vectorEffect="non-scaling-stroke"
      >
        <path d={woodPillarGrain("left", pillarY, pillarH)} />
        <path d={woodPillarGrain("right", pillarY, pillarH)} />
      </g>
    </g>
  );
}

type Props = {
  barProgress: number;
  timeLabel: string;
  ariaLabel: string;
  testId?: string;
  /** Opens flask income help (upper bulb hit target). */
  onHelpClick?: () => void;
};

export default function V3WaitTimerHourglass({
  barProgress,
  timeLabel,
  ariaLabel,
  testId = "v3-root-wait-timer-capsule",
  onHelpClick,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const laidClipId = `v3-hg-clip-${uid}-laid`;
  const [cutY, setCutY] = useState(V3_HOURGLASS_DEFAULT_LID_CUT_Y);

  const segments = splitV3HourglassProgress({ barProgress, cutY });
  const fillPct = Math.round(segments.overall * 100);
  const fillW = V3_HOURGLASS_VIEW.height * segments.overall;

  // Drive flask + chest capital-bulb fills from one overall progress.
  useLayoutEffect(() => {
    const host = rootRef.current?.closest(
      "[data-v3-underground-wipe], [data-v3-capital-flask-host], [data-v3-capital-chest-host]",
    ) as HTMLElement | null;
    if (!host) return;
    host.style.setProperty("--v3-hg-fill", segmentFillPct(segments.overall));
    host.style.setProperty("--v3-hg-fill-button", segmentFillPct(segments.button));
    host.style.setProperty("--v3-hg-fill-mid", segmentFillPct(segments.mid));
    host.style.setProperty("--v3-hg-fill-upper", segmentFillPct(segments.upper));
  }, [segments.overall, segments.button, segments.mid, segments.upper]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const scope = root?.closest(".game-area--v3-roots") ?? root;
    if (!scope) return;
    const styles = getComputedStyle(scope);
    const tuck = parseFloat(styles.getPropertyValue("--v3-hourglass-tuck"));
    const height = parseFloat(
      styles.getPropertyValue("--v3-hourglass-height"),
    );
    if (Number.isFinite(tuck) && height > 0) {
      setCutY(v3HourglassLidCutY(tuck, height));
    }
  }, []);

  return (
    <div
      ref={rootRef}
      className="v3-root-wait-timer-capsule v3-root-wait-timer-capsule--hourglass"
      data-testid={testId}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={fillPct}
      aria-label={ariaLabel}
      data-timer-capsule="true"
      data-timer-shape="hourglass"
      data-timer-fill-pct={String(fillPct)}
      data-v3-hourglass-part="upper"
    >
      <svg
        className="v3-root-wait-timer-hourglass"
        viewBox={`0 0 ${V3_HOURGLASS_LAID_VIEW.width} ${V3_HOURGLASS_LAID_VIEW.height}`}
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
        preserveAspectRatio="none"
        overflow="visible"
      >
        <defs>
          <clipPath id={laidClipId}>
            <path
              d={V3_HOURGLASS_OUTER_PATH}
              transform={`${V3_HOURGLASS_LAID_TRANSFORM} translate(${V3_HOURGLASS_GLASS_OFFSET.x} ${V3_HOURGLASS_GLASS_OFFSET.y})`}
            />
          </clipPath>
        </defs>
        <g transform={V3_HOURGLASS_LAID_TRANSFORM}>
          <HourglassWoodFrame layer="back" />
          <g
            transform={`translate(${V3_HOURGLASS_GLASS_OFFSET.x} ${V3_HOURGLASS_GLASS_OFFSET.y})`}
          >
            <path
              className="v3-root-wait-timer-hourglass__shell"
              d={V3_HOURGLASS_OUTER_PATH}
            />
          </g>
        </g>
        <g clipPath={`url(#${laidClipId})`}>
          <rect
            className="v3-root-wait-timer-capsule__fill"
            data-timer-fill="true"
            data-timer-fill-dir="ltr"
            data-v3-hourglass-fill="upper"
            x={V3_HOURGLASS_LAID_GLASS_LEFT}
            y={0}
            width={fillW}
            height={V3_HOURGLASS_LAID_VIEW.height}
          />
        </g>
        <g transform={V3_HOURGLASS_LAID_TRANSFORM}>
          <g
            transform={`translate(${V3_HOURGLASS_GLASS_OFFSET.x} ${V3_HOURGLASS_GLASS_OFFSET.y})`}
          >
            <path
              className="v3-root-wait-timer-hourglass__rim"
              d={V3_HOURGLASS_OUTER_PATH}
              fill="none"
            />
          </g>
          <HourglassWoodFrame layer="front" />
        </g>
      </svg>

      <div
        className="v3-root-wait-timer-upper"
        data-timer-upper="true"
        aria-hidden="true"
      >
        <span
          className="v3-root-wait-timer-icon"
          data-timer-energy-icon="true"
        >
          <Zap strokeWidth={2.25} fill="none" aria-hidden="true" />
        </span>
      </div>
      <div
        className="v3-root-wait-timer-lower"
        data-timer-lower="true"
        aria-hidden="true"
      >
        <span
          className="v3-root-wait-timer-capsule__time"
          data-timer-hours={
            timeLabel.includes("д") || timeLabel.split(":").length >= 3
              ? "true"
              : undefined
          }
        >
          {timeLabel}
        </span>
      </div>
      {onHelpClick ? (
        <button
          type="button"
          className="v3-root-wait-timer-help-hit"
          data-flask-help-hit="true"
          aria-label="Что означает колба дохода"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onHelpClick();
          }}
        />
      ) : null}
    </div>
  );
}
