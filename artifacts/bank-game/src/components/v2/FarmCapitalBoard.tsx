/**
 * Vault field mode — farm capital map + confirm slider.
 * Click an object, set the amount, ✓ to apply or ✕ to cancel.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import vaultArtUrl from "@/assets/vault-field.webp";
import treeArtUrl from "@/assets/apple-tree-stage1-bare.webp";
import storageArtUrl from "@/assets/warehouse-field.webp";
import juiceArtUrl from "@/assets/factory-field.webp";
import coinArtUrl from "@/assets/farm-capital-coins.webp";
import confirmCoinUrl from "@/assets/farm-capital-confirm-coins.webp";
import plusArtUrl from "@/assets/farm-capital-plus.webp";
import sliderHintArrowUrl from "@/assets/hint-arrow.webp";
import {
  FARM_CAPITAL_LABELS,
  FARM_CAPITAL_SLIDER_STEP,
  applyFarmCapitalAssign,
  applyTutorialSafeTreeAssign,
  applyTutorialSafeWarehouseAssign,
  farmCapitalDisplayedAmount,
  farmCapitalSnapshotKey,
  farmCapitalSliderPool,
  formatFarmCapitalAmount,
  isFarmCapitalObjectInteractive,
  type FarmAllocatableObject,
  type FarmCapitalPublic,
} from "@/lib/farmCapital";
import { resolveTutorialVaultInterior } from "@/lib/tutorialHighlight";

const ART: Record<FarmAllocatableObject, string> = {
  safe: vaultArtUrl,
  tree: treeArtUrl,
  storage: storageArtUrl,
  juice: juiceArtUrl,
};

/** Painted names. Tree stays «Дерево» in farm capital data; the board says «Яблоня». */
const CELL_TITLES: Record<FarmAllocatableObject, string> = {
  safe: FARM_CAPITAL_LABELS.safe,
  tree: "Яблоня",
  storage: FARM_CAPITAL_LABELS.storage,
  juice: FARM_CAPITAL_LABELS.juice,
};

const ORDER: FarmAllocatableObject[] = [
  "safe",
  "storage",
  "tree",
  "juice",
];

type Props = {
  capital: FarmCapitalPublic;
  busy?: boolean;
  onClose?: () => void;
  onAssign: (input: { object: FarmAllocatableObject; amount: number }) => void;
  /**
   * Early tutorial, only the safe is built. Tree, storage and juice
   * stay in the same cells but show a plus instead of their cards.
   */
  unbuiltSlots?: boolean;
  /** Objects already built, so they stay real cards while others are pluses. */
  builtSlots?: readonly FarmAllocatableObject[];
  /** Tutorial: arrow on the slider until the player presses it. */
  showSliderHint?: boolean;
  /** Stage 8: the safe slider sends capital to the apple tree. */
  treeTransfer?: boolean;
  /** Stage 9: the safe slider sends capital to the factory. */
  juiceTransfer?: boolean;
  /** Card selected when the vault opens. Falls back to the safe. */
  initialSelected?: FarmAllocatableObject;
  /** Stage 4: white pulse around the close button. */
  highlightClose?: boolean;
  /**
   * Tutorial transfer. Frames this cell until it is selected, then the
   * amount, then «Перевести» after the slider gesture ends. Never two
   * at once, and never with the close pulse.
   */
  focusObject?: "storage" | "tree" | "juice" | null;
};

/** Keys that move a native range. Tab and letters leave the gesture alone. */
const SLIDER_VALUE_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

export default function FarmCapitalBoard({
  capital,
  busy,
  onClose,
  onAssign,
  unbuiltSlots = false,
  builtSlots,
  showSliderHint = false,
  treeTransfer = false,
  juiceTransfer = false,
  initialSelected = "safe",
  highlightClose = false,
  focusObject = null,
}: Props) {
  const slotUnbuilt = (id: FarmAllocatableObject) =>
    unbuiltSlots && id !== "safe" && !builtSlots?.includes(id);
  const [selected, setSelected] = useState<FarmAllocatableObject | null>(() =>
    initialSelected !== "safe" && slotUnbuilt(initialSelected)
      ? "safe"
      : initialSelected,
  );
  const [draft, setDraft] = useState<FarmCapitalPublic>(capital);
  const [sliderHintGone, setSliderHintGone] = useState(false);
  /** Slider gesture has ended. A new drag or keypress clears it. */
  const [sliderSettled, setSliderSettled] = useState(false);
  const sliderPointerDown = useRef(false);
  const scaleInputRef = useRef<HTMLInputElement>(null);
  const committedKey = farmCapitalSnapshotKey(capital);
  const capitalRef = useRef(capital);
  capitalRef.current = capital;

  useEffect(() => {
    setDraft(capitalRef.current);
  }, [committedKey]);

  useEffect(() => {
    sliderPointerDown.current = false;
    setSliderSettled(false);
  }, [focusObject]);

  useEffect(() => {
    const endPointer = () => {
      if (!sliderPointerDown.current) return;
      sliderPointerDown.current = false;
      setSliderSettled(true);
    };
    window.addEventListener("pointerup", endPointer);
    window.addEventListener("pointercancel", endPointer);
    return () => {
      window.removeEventListener("pointerup", endPointer);
      window.removeEventListener("pointercancel", endPointer);
    };
  }, []);

  useEffect(() => {
    const el = scaleInputRef.current;
    if (!el) return;
    const commit = () => setSliderSettled(true);
    el.addEventListener("change", commit);
    return () => el.removeEventListener("change", commit);
  }, []);

  const beginSliderEdit = () => {
    setSliderSettled(false);
    if (showSliderHint) setSliderHintGone(true);
  };

  const slider =
    selected != null ? farmCapitalSliderPool(capital, selected) : null;
  /** Built warehouse during the tutorial: the slider only moves safe ↔ storage. */
  const warehouseExchange =
    unbuiltSlots && builtSlots?.includes("storage") === true;
  const treeBuilt =
    unbuiltSlots && builtSlots?.includes("tree") === true;
  const juiceBuilt =
    unbuiltSlots && builtSlots?.includes("juice") === true;
  /** Stage 8: lowering the safe sends that amount onto the apple tree. */
  const safeToTree = treeBuilt && treeTransfer && selected === "safe";
  /** Stage 9: the factory slider can take capital from the whole farm, except the yard. */
  const factorySlider = juiceBuilt && juiceTransfer && selected === "juice";
  /** Lowering the safe sends the difference to the tree, which is still a plus. */
  const safeFloor =
    unbuiltSlots && selected === "safe" && !warehouseExchange && !safeToTree
      ? Math.max(0, Number(capital.safe) || 0)
      : null;
  const sliderMin = safeFloor ?? slider?.min ?? 0;
  const sliderMax = safeToTree
    ? Math.max(0, Number(capital.safe) || 0) +
      Math.max(0, Number(capital.tree) || 0)
    : warehouseExchange && (selected === "safe" || selected === "storage")
      ? Math.max(0, Number(capital.safe) || 0) +
        Math.max(0, Number(capital.storage) || 0)
      : (slider?.max ?? 0);
  const dirty =
    selected != null && draft[selected] !== capital[selected];
  const sliderValue = selected != null ? draft[selected] : 0;
  const sliderPct =
    sliderMax > 0
      ? Math.min(100, Math.max(0, (100 * sliderValue) / sliderMax))
      : 0;
  const showThumb = selected != null;
  const sliderHintDir =
    selected === "safe"
      ? "left"
      : selected === "storage" || selected === "tree" || selected === "juice"
        ? "right"
        : null;
  const showSliderArrow =
    showSliderHint && !sliderHintGone && showThumb && sliderHintDir != null;
  const transferAmount = selected != null ? draft[selected] : 0;
  const interior = resolveTutorialVaultInterior({
    focusObject,
    highlightClose,
    selected,
    focusUnbuilt: focusObject != null && slotUnbuilt(focusObject),
    dirty,
    busy: busy === true,
    sliderSettled,
  });

  return (
    <div className="farm-capital-board" data-farm-capital-board="true">
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
        <filter
          id="farm-capital-coin-outline"
          x="-40%"
          y="-40%"
          width="180%"
          height="180%"
          colorInterpolationFilters="sRGB"
        >
          <feMorphology in="SourceAlpha" operator="dilate" radius="1" result="dilated" />
          <feFlood floodColor="#8a5a10" result="color" />
          <feComposite in="color" in2="dilated" operator="in" result="outline" />
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </svg>
      <header className="farm-capital-head">
        <img
          className="farm-capital-head-mark"
          src={vaultArtUrl}
          alt=""
          data-farm-capital-art="safe"
        />
        <h2 className="farm-capital-title">Сейф</h2>
        <button
          type="button"
          className="farm-capital-close"
          data-farm-capital-cancel="true"
          aria-label="Закрыть"
          onClick={() => {
            onClose?.();
          }}
        >
          {interior === "close" ? (
            <span
              className="tutorial-vault-line farm-capital-close-hint"
              data-tutorial-vault-close-hint="true"
              aria-hidden="true"
            />
          ) : null}
        </button>
      </header>
      <div className="farm-capital-body">
        <p className="farm-capital-total">
          Общий капитал: {formatFarmCapitalAmount(draft.total)}
        </p>
        <p className="farm-capital-hint">
          Выберите объект, куда перевести капитал
        </p>
        <div className="farm-capital-row" role="list">
          {ORDER.map((id) => {
            const unbuilt = slotUnbuilt(id);
            const interactive = isFarmCapitalObjectInteractive(id) && !unbuilt;
            const active = selected === id && interactive;
            return (
              <button
                key={id}
                type="button"
                role="listitem"
                className={`farm-capital-cell${
                  active ? " farm-capital-cell--active" : ""
                }${unbuilt ? " farm-capital-cell--unbuilt" : ""}`}
                data-farm-capital-object={id}
                data-farm-capital-unbuilt={unbuilt ? "true" : undefined}
                disabled={!interactive || busy}
                aria-pressed={active}
                aria-label={unbuilt ? "Новый объект" : CELL_TITLES[id]}
                onClick={() => {
                  if (!interactive) return;
                  setDraft(capital);
                  setSelected((cur) => (cur === id ? null : id));
                  sliderPointerDown.current = false;
                  setSliderSettled(false);
                }}
              >
                {interior === "cell" && id === focusObject ? (
                  <span
                    className="tutorial-zoom-frame"
                    data-tutorial-capital-cell="true"
                    aria-hidden="true"
                  />
                ) : null}
                {unbuilt ? (
                  <>
                    <img
                      className="farm-capital-plus"
                      src={plusArtUrl}
                      alt=""
                      draggable={false}
                      data-farm-capital-plus="true"
                    />
                    <span className="farm-capital-cell-icon" aria-hidden="true" />
                    <span className="farm-capital-cell-name" aria-hidden="true">
                      {"\u00a0"}
                    </span>
                    <span className="farm-capital-cell-amount" aria-hidden="true">
                      <span className="farm-capital-coin" />
                      {"\u00a0"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="farm-capital-cell-icon" aria-hidden="true">
                      <img src={ART[id]} alt="" data-farm-capital-art={id} />
                    </span>
                    <span className="farm-capital-cell-name">{CELL_TITLES[id]}</span>
                    <span className="farm-capital-cell-amount">
                      <img
                        className="farm-capital-coin"
                        src={coinArtUrl}
                        alt=""
                        data-farm-capital-coin="true"
                      />
                      {formatFarmCapitalAmount(farmCapitalDisplayedAmount(draft, id))}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <div
          className="farm-capital-slider"
          data-farm-capital-slider={selected ? "true" : "idle"}
        >
          {interior === "amount" ? (
            <span
              className="tutorial-vault-line tutorial-capital-amount-frame"
              data-tutorial-capital-amount="true"
              aria-hidden="true"
            />
          ) : null}
          <div className="farm-capital-amount-head">
            <span>Сумма перевода</span>
            <span className="farm-capital-amount-value">
              {formatFarmCapitalAmount(transferAmount)}
            </span>
          </div>
          <label
            className="farm-capital-scale"
            style={
              {
                "--farm-capital-slider-p": sliderPct / 100,
              } as CSSProperties
            }
          >
            <span className="farm-capital-scale-rail" aria-hidden="true">
              {showThumb ? (
                <span className="farm-capital-scale-fill" />
              ) : null}
            </span>
            {showThumb ? (
              <span
                className="farm-capital-scale-thumb"
                aria-hidden="true"
              />
            ) : null}
            <input
              ref={scaleInputRef}
              className="farm-capital-scale-input"
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={FARM_CAPITAL_SLIDER_STEP}
              value={sliderValue}
              disabled={!selected || busy}
              aria-label={
                selected ? `Капитал: ${CELL_TITLES[selected]}` : "Капитал"
              }
              onPointerDown={() => {
                sliderPointerDown.current = true;
                beginSliderEdit();
              }}
              onPointerUp={() => {
                sliderPointerDown.current = false;
                setSliderSettled(true);
              }}
              onPointerCancel={() => {
                sliderPointerDown.current = false;
                setSliderSettled(true);
              }}
              onKeyDown={(e) => {
                if (!SLIDER_VALUE_KEYS.has(e.key)) return;
                beginSliderEdit();
              }}
              onKeyUp={(e) => {
                if (!SLIDER_VALUE_KEYS.has(e.key)) return;
                setSliderSettled(true);
              }}
              onBlur={() => {
                if (sliderPointerDown.current) return;
                setSliderSettled(true);
              }}
              onChange={(e) => {
                if (!selected || slotUnbuilt(selected)) return;
                const requested = Number(e.target.value);
                if (factorySlider) {
                  setDraft(applyFarmCapitalAssign(capital, "juice", requested));
                  return;
                }
                if (treeBuilt && selected === "tree") {
                  setDraft(applyFarmCapitalAssign(capital, "tree", requested));
                  return;
                }
                if (safeToTree) {
                  setDraft(
                    applyTutorialSafeTreeAssign(capital, "safe", requested),
                  );
                  return;
                }
                if (
                  warehouseExchange &&
                  (selected === "safe" || selected === "storage")
                ) {
                  setDraft(
                    applyTutorialSafeWarehouseAssign(capital, selected, requested),
                  );
                  return;
                }
                const amount =
                  safeFloor != null ? Math.max(safeFloor, requested) : requested;
                setDraft(applyFarmCapitalAssign(capital, selected, amount));
              }}
            />
            {showSliderArrow ? (
              <span
                className={`farm-capital-scale-hint farm-capital-scale-hint--${sliderHintDir}`}
                data-farm-capital-slider-hint={sliderHintDir}
                aria-hidden="true"
              >
                <img src={sliderHintArrowUrl} alt="" draggable={false} />
              </span>
            ) : null}
          </label>
        </div>
        <span className="tutorial-action-host tutorial-action-host--confirm">
        <button
          type="button"
          className="farm-capital-confirm"
          data-farm-capital-confirm="true"
          aria-label="Подтвердить"
          disabled={!selected || busy}
          onClick={() => {
            if (!selected || !dirty || slotUnbuilt(selected)) return;
            if (factorySlider) {
              onAssign({ object: "juice", amount: draft.juice });
              return;
            }
            if (treeBuilt && selected === "tree") {
              onAssign({ object: "tree", amount: draft.tree });
              return;
            }
            if (safeToTree) {
              onAssign({ object: "tree", amount: draft.tree });
              return;
            }
            if (
              warehouseExchange &&
              (selected === "safe" || selected === "storage")
            ) {
              onAssign({ object: "storage", amount: draft.storage });
              return;
            }
            onAssign({ object: selected, amount: draft[selected] });
          }}
        >
          <img
            className="farm-capital-confirm-coins"
            src={confirmCoinUrl}
            alt=""
          />
          Перевести
        </button>
        {interior === "confirm" ? (
          <span
            className="tutorial-vault-line tutorial-inset-frame"
            data-tutorial-capital-confirm="true"
            aria-hidden="true"
          />
        ) : null}
        </span>
      </div>
    </div>
  );
}
