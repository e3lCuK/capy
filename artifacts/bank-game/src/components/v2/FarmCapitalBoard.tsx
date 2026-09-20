/**
 * Vault field mode — farm capital map + confirm slider.
 * Click an object, set the amount, ✓ to apply or ✕ to cancel.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Factory, Warehouse, X } from "lucide-react";
import { FarmTreeIcon } from "@/components/TreeSVG";
import { VaultSafeIcon } from "@/components/VaultWidget";
import {
  FARM_CAPITAL_LABELS,
  FARM_CAPITAL_SLIDER_STEP,
  applyFarmCapitalAssign,
  farmCapitalDisplayedAmount,
  farmCapitalSnapshotKey,
  farmCapitalSliderPool,
  formatFarmCapitalAmount,
  isFarmCapitalObjectInteractive,
  type FarmAllocatableObject,
  type FarmCapitalPublic,
} from "@/lib/farmCapital";

const ICONS: Record<"storage" | "juice", typeof Warehouse> = {
  storage: Warehouse,
  juice: Factory,
};

const ORDER: FarmAllocatableObject[] = [
  "safe",
  "tree",
  "storage",
  "juice",
];

type Props = {
  capital: FarmCapitalPublic;
  busy?: boolean;
  onAssign: (input: { object: FarmAllocatableObject; amount: number }) => void;
};

export default function FarmCapitalBoard({ capital, busy, onAssign }: Props) {
  const [selected, setSelected] = useState<FarmAllocatableObject | null>(null);
  const [draft, setDraft] = useState<FarmCapitalPublic>(capital);
  const committedKey = farmCapitalSnapshotKey(capital);
  const capitalRef = useRef(capital);
  capitalRef.current = capital;

  useEffect(() => {
    setDraft(capitalRef.current);
  }, [committedKey]);

  const slider =
    selected != null ? farmCapitalSliderPool(capital, selected) : null;
  const dirty =
    selected != null && draft[selected] !== capital[selected];
  const sliderPct =
    selected != null && slider != null && slider.max > 0
      ? Math.min(100, Math.max(0, (100 * draft[selected]) / slider.max))
      : 0;

  function resetDraft() {
    setDraft(capital);
  }

  return (
    <div className="farm-capital-board" data-farm-capital-board="true">
      <p className="farm-capital-total">
        Общий капитал: {formatFarmCapitalAmount(draft.total)}
      </p>
      <div className="farm-capital-row" role="list">
        {ORDER.map((id) => {
          const Icon = ICONS[id];
          const interactive = isFarmCapitalObjectInteractive(id);
          const active = selected === id;
          return (
            <button
              key={id}
              type="button"
              role="listitem"
              className={`farm-capital-cell${
                active ? " farm-capital-cell--active" : ""
              }`}
              data-farm-capital-object={id}
              disabled={!interactive || busy}
              aria-pressed={active}
              aria-label={FARM_CAPITAL_LABELS[id]}
              onClick={() => {
                if (!interactive) return;
                setDraft(capital);
                setSelected((cur) => (cur === id ? null : id));
              }}
            >
              <span className="farm-capital-cell-icon" aria-hidden="true">
                {id === "safe" ? (
                  <VaultSafeIcon size={16} strokeWidth={2.25} />
                ) : id === "tree" || !Icon ? (
                  <FarmTreeIcon size={16} strokeWidth={2.25} />
                ) : (
                  <Icon size={16} strokeWidth={2.25} />
                )}
              </span>
              <span className="farm-capital-cell-name">
                {FARM_CAPITAL_LABELS[id]}
              </span>
              <span className="farm-capital-cell-amount">
                {formatFarmCapitalAmount(
                  farmCapitalDisplayedAmount(draft, id),
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div
        className="farm-capital-slider"
        data-farm-capital-slider={selected ? "true" : "idle"}
      >
        <p className="farm-capital-slider-label">
          {selected
            ? `${FARM_CAPITAL_LABELS[selected]} — ${formatFarmCapitalAmount(draft[selected])}`
            : "\u00a0"}
        </p>
        <div className="farm-capital-slider-row">
          <button
            type="button"
            className="farm-capital-slider-btn"
            data-farm-capital-cancel="true"
            aria-label="Отмена"
            disabled={!selected || busy}
            onClick={() => {
              resetDraft();
              setSelected(null);
            }}
          >
            <X size={14} strokeWidth={2.25} />
          </button>
          <label className="farm-capital-slider-track">
            <input
              type="range"
              min={slider?.min ?? 0}
              max={slider?.max ?? 0}
              step={FARM_CAPITAL_SLIDER_STEP}
              value={selected ? draft[selected] : 0}
              style={
                {
                  "--farm-capital-slider-pct": `${sliderPct}%`,
                } as CSSProperties
              }
              disabled={!selected || busy || (slider?.max ?? 0) <= 0}
              aria-label={
                selected
                  ? `Капитал: ${FARM_CAPITAL_LABELS[selected]}`
                  : "Капитал"
              }
              onChange={(e) => {
                if (!selected) return;
                setDraft(
                  applyFarmCapitalAssign(
                    capital,
                    selected,
                    Number(e.target.value),
                  ),
                );
              }}
            />
          </label>
          <button
            type="button"
            className="farm-capital-slider-btn farm-capital-slider-btn--ok"
            data-farm-capital-confirm="true"
            aria-label="Подтвердить"
            disabled={!selected || busy || !dirty}
            onClick={() => {
              if (!selected || !dirty) return;
              onAssign({ object: selected, amount: draft[selected] });
            }}
          >
            <Check size={14} strokeWidth={2.25} />
          </button>
        </div>
      </div>
    </div>
  );
}
