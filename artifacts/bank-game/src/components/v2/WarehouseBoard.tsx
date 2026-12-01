/**
 * Warehouse stock — apples, juice, and gears as reward cards.
 * Spending a gear to raise capacity lives on the capacity plus.
 */

import appleArtUrl from "@/assets/warehouse-apple.webp";
import juiceArtUrl from "@/assets/warehouse-juice.webp";
import gearArtUrl from "@/assets/warehouse-gear.webp";
import questionArtUrl from "@/assets/warehouse-question.webp";
import type { WarehousePublicState } from "@/lib/warehouse";

type Props = {
  warehouse: WarehousePublicState;
  /** Tutorial resources: gear first, unknown stocks shown as question marks. */
  tutorialStock?: boolean;
  /** After the apple tree is built, the apple stock is a real resource. */
  revealApples?: boolean;
  /** After the factory is built, the juice stock is a real resource. */
  revealJuice?: boolean;
  /** Kept so older call sites still type-check. Spend is the capacity plus. */
  onUseGear?: () => void;
};

function StockIcon({ src }: { src: string }) {
  return (
    <img
      className="warehouse-board-item-icon"
      src={src}
      alt=""
      draggable={false}
    />
  );
}

function stockClass(count: number) {
  return `warehouse-board-item${count > 0 ? "" : " warehouse-board-item--empty"}`;
}

const STOCK = [
  {
    id: "apples",
    name: "Яблоки",
    art: appleArtUrl,
    count: (warehouse: WarehousePublicState) => warehouse.apples,
  },
  {
    id: "juice",
    name: "Сок",
    art: juiceArtUrl,
    count: (warehouse: WarehousePublicState) => warehouse.juice,
  },
  {
    id: "gears",
    name: "Шестерёнки",
    art: gearArtUrl,
    count: (warehouse: WarehousePublicState) => warehouse.gearCount,
  },
] as const;

export default function WarehouseBoard({
  warehouse,
  tutorialStock = false,
  revealApples = false,
  revealJuice = false,
}: Props) {
  const items = STOCK.map((item, index) => ({
    ...item,
    index,
    amount: item.count(warehouse),
  })).sort((a, b) => {
    if (tutorialStock) {
      if (a.id === "gears") return -1;
      if (b.id === "gears") return 1;
    }
    return b.amount - a.amount || a.index - b.index;
  });

  return (
    <div className="warehouse-board" data-warehouse-board="true">
      <ul className="warehouse-board-items" data-warehouse-items="true">
        {items.map((item) => {
          const hidden =
            tutorialStock &&
            item.id !== "gears" &&
            !(revealApples && item.id === "apples") &&
            !(revealJuice && item.id === "juice");
          return (
          <li key={item.id}>
            <div
              className={stockClass(item.amount)}
              data-warehouse-item={item.id}
              aria-label={hidden ? "Неизвестный ресурс" : `${item.name} ${item.amount}`}
            >
              <StockIcon
                src={hidden ? questionArtUrl : item.art}
              />
              {hidden ? null : (
                <>
                  <span className="warehouse-board-item-name">{item.name}</span>
                  <span
                    className="warehouse-board-item-count"
                    data-warehouse-item-count={item.id}
                  >
                    {item.amount}
                  </span>
                </>
              )}
            </div>
          </li>
          );
        })}
      </ul>
    </div>
  );
}
