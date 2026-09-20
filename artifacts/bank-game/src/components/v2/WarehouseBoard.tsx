/**
 * Warehouse stock — apples, juice, gears as activity-sized tiles.
 * Gear tile spends one gear to raise capacity.
 */

import type { CSSProperties } from "react";
import { Apple } from "lucide-react";
import { WarehouseGearIcon } from "@/components/FertilizerIcon";
import type { WarehousePublicState } from "@/lib/warehouse";

type Props = {
  warehouse: WarehousePublicState;
  busy?: boolean;
  onUseGear: () => void;
};

function JuiceStockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      data-warehouse-juice="true"
    >
      <path
        d="M8 3h8M9 3v3h6V3M8.2 6h7.6L17.2 20H6.8z"
        stroke="currentColor"
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StockGlyph({ kind }: { kind: "apples" | "juice" | "gears" }) {
  if (kind === "apples") {
    return <Apple size={16} strokeWidth={2.25} aria-hidden="true" />;
  }
  if (kind === "juice") {
    return <JuiceStockIcon size={16} />;
  }
  return <WarehouseGearIcon size={16} />;
}

export default function WarehouseBoard({
  warehouse,
  busy,
  onUseGear,
}: Props) {
  const canSpend = warehouse.gearCount >= 1 && busy !== true;
  const gearsLabel = canSpend
    ? `Шестерёнки ${warehouse.gearCount}. Увеличить вместимость`
    : `Шестерёнки ${warehouse.gearCount}`;

  return (
    <div className="warehouse-board" data-warehouse-board="true">
      <ul className="warehouse-board-items" data-warehouse-items="true">
        <li>
          <div
            className="warehouse-board-item"
            data-warehouse-item="apples"
            style={{ "--ac": "#ffc107" } as CSSProperties}
            aria-label={`Яблоки ${warehouse.apples}`}
          >
            <StockGlyph kind="apples" />
            <span
              className="warehouse-board-item-count"
              data-warehouse-item-count="apples"
            >
              {warehouse.apples}
            </span>
          </div>
        </li>
        <li>
          <div
            className="warehouse-board-item"
            data-warehouse-item="juice"
            style={{ "--ac": "#ef4444" } as CSSProperties}
            aria-label={`Сок ${warehouse.juice}`}
          >
            <StockGlyph kind="juice" />
            <span
              className="warehouse-board-item-count"
              data-warehouse-item-count="juice"
            >
              {warehouse.juice}
            </span>
          </div>
        </li>
        <li>
          <button
            type="button"
            className="warehouse-board-item warehouse-board-item--spend"
            data-warehouse-item="gears"
            data-warehouse-spend="true"
            style={{ "--ac": "#f0a020" } as CSSProperties}
            aria-label={gearsLabel}
            disabled={!canSpend}
            onClick={() => {
              if (!canSpend) return;
              onUseGear();
            }}
          >
            <StockGlyph kind="gears" />
            <span
              className="warehouse-board-item-count"
              data-warehouse-item-count="gears"
            >
              {warehouse.gearCount}
            </span>
          </button>
        </li>
      </ul>
    </div>
  );
}
