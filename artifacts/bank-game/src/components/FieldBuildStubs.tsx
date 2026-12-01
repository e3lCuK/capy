/**
 * Unbuilt farm plots during the first tutorial step.
 * Same host, art, and cell-center seat as the permanent locked lots.
 */

import { useLayoutEffect } from "react";
import stubLotUrl from "@/assets/stub-lot-field.webp";

export const FIELD_BUILD_STUB_BOOT_URL = stubLotUrl;
import { FIELD_ISO_OBJECTS, type FieldIsoObjectId } from "@/lib/fieldIsoObjects";
import { stubLotFieldArtImageStyle } from "@/lib/stubLotFieldArt";

const BUILD_STUB_IDS = ["tree", "factory", "warehouse", "dvorishche", "vault"] as const;

/**
 * Outer edge of stub-lot-field.webp (1024×682), just outside the stones
 * and the lock sign. Same box and transform as the sprite, so the line
 * follows the pad instead of the 2:1 cell diamond.
 */
const STUB_LOT_OUTLINE =
  "517,2 475,22 98,268 44,306 32,332 33,368 48,388 473,680 543,681 550,677 964,397 983,381 992,361 990,323 974,303 632,77 595,51 578,33 528,3";

function LotPulseButton({
  label,
  onClick,
}: {
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className="field-stub-vault-frame"
      style={stubLotFieldArtImageStyle()}
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick?.();
      }}
    >
      <svg viewBox="0 0 1024 682" preserveAspectRatio="none">
        <polygon points={STUB_LOT_OUTLINE} />
      </svg>
    </button>
  );
}

export type FieldBuildStubId = (typeof BUILD_STUB_IDS)[number];

export function isFieldBuildStubId(id: FieldIsoObjectId): id is FieldBuildStubId {
  return (BUILD_STUB_IDS as readonly string[]).includes(id);
}

export default function FieldBuildStubs({
  ids,
  onPlantTree,
  plantBusy = false,
  highlightVault = false,
  onBuildVault,
  highlightWarehouse = false,
  onBuildWarehouse,
  highlightTree = false,
  highlightFactory = false,
  onBuildFactory,
  highlightDvorishche = false,
  onBuildDvorishche,
  arrivingIds = [],
  onArrived,
}: {
  ids: readonly FieldBuildStubId[];
  onPlantTree?: () => void;
  plantBusy?: boolean;
  /** Dashed pulse on the vault lot during the "build the safe" line. */
  highlightVault?: boolean;
  onBuildVault?: () => void;
  /** Dashed pulse on the warehouse lot during the "build the warehouse" line. */
  highlightWarehouse?: boolean;
  onBuildWarehouse?: () => void;
  /** Dashed pulse on the apple-tree lot during stage 8. */
  highlightTree?: boolean;
  /** Dashed pulse on the factory lot during stage 9 replica 1. */
  highlightFactory?: boolean;
  onBuildFactory?: () => void;
  /** Dashed pulse on the yard lot during stage 10 replica 1. */
  highlightDvorishche?: boolean;
  onBuildDvorishche?: () => void;
  /** Lots fading in. The pulse and the click wait until `onArrived`. */
  arrivingIds?: readonly FieldBuildStubId[];
  onArrived?: (id: FieldBuildStubId) => void;
}) {
  const arrivingKey = arrivingIds.join(",");
  useLayoutEffect(() => {
    if (!arrivingKey || onArrived == null) return;
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const id of arrivingKey.split(",") as FieldBuildStubId[]) onArrived(id);
  }, [arrivingKey, onArrived]);
  return (
    <div className="field-stub-layer" data-field-build-stub-layer="true">
      {ids.map((id) => {
        const seat = FIELD_ISO_OBJECTS[id];
        const seatStyle = {
          left: `calc(var(--field-world-${id}-x) - var(--field-camera-x))`,
          bottom: `calc(var(--field-iso-${id}-bottom) + var(--field-world-y-shift))`,
        };
        const art = (
          <img
            className="field-stub-art"
            data-field-boot-art=""
            data-grid-platform="true"
            data-field-build-stub={id}
            src={FIELD_BUILD_STUB_BOOT_URL}
            alt=""
            draggable={false}
            style={stubLotFieldArtImageStyle()}
          />
        );
        const treeMark =
          id === "tree" && highlightTree && onPlantTree != null ? (
            <LotPulseButton label="Построить яблоню" onClick={onPlantTree} />
          ) : null;
        const arriving = arrivingIds.includes(id);
        const plantable = id === "tree" && onPlantTree != null && treeMark == null && !arriving;
        const hostClass = `field-stub-host${plantable ? " field-stub-host--hit" : ""}${
          arriving ? " field-stub-host--arrive" : ""
        }`;
        const markArrived = (event: { animationName: string; target: EventTarget | null; currentTarget: EventTarget | null }) => {
          if (event.target !== event.currentTarget) return;
          if (event.animationName !== "tutorial-build-lot-in") return;
          onArrived?.(id);
        };
        const vaultMark =
          id === "vault" && highlightVault ? (
            <LotPulseButton label="Построить сейф" onClick={onBuildVault} />
          ) : null;
        const warehouseMark =
          id === "warehouse" && highlightWarehouse ? (
            <LotPulseButton label="Построить склад" onClick={onBuildWarehouse} />
          ) : null;
        const factoryMark =
          id === "factory" && highlightFactory ? (
            <LotPulseButton label="Построить завод" onClick={onBuildFactory} />
          ) : null;
        const yardMark =
          id === "dvorishche" && highlightDvorishche ? (
            <LotPulseButton label="Построить дворище" onClick={onBuildDvorishche} />
          ) : null;
        return plantable ? (
          <button
            key={id}
            type="button"
            className={hostClass}
            data-field-stub="true"
            data-tutorial-plant-pad="true"
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            style={seatStyle}
            aria-label="Посадите росток"
            disabled={plantBusy}
            onAnimationEnd={markArrived}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onPlantTree();
            }}
          >
            {art}
            {vaultMark}
            {warehouseMark}
            {treeMark}
            {factoryMark}
            {yardMark}
          </button>
        ) : (
          <div
            key={id}
            className={hostClass}
            data-field-stub="true"
            data-field-stub-arriving={arriving ? "true" : undefined}
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            style={seatStyle}
            onAnimationEnd={markArrived}
          >
            {art}
            {vaultMark}
            {warehouseMark}
            {treeMark}
            {factoryMark}
            {yardMark}
          </div>
        );
      })}
    </div>
  );
}
