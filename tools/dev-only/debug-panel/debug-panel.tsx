import { useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import hudWrenchArtUrl from "@/assets/hud-wrench.webp";
import { api } from "@/lib/api";
import { normalizeV2Roots } from "@/lib/v2Roots";
import { normalizeV2Excess } from "@/components/v2/EconomyV2EnergyDebugControls";
import { normalizeEconomyV3RootsSnapshot } from "@/lib/v3Roots";
import {
  getEconomyV2DebugBridge,
  readEconomyV2DebugSnapshot,
  subscribeEconomyV2DebugSnapshot,
  bumpEconomyV2ExcessDebugMutationSeq,
} from "@/lib/economyV2DebugBridge";
import {
  formatBankDebugParts,
  formatRootsDebugParts,
  parseNonNegativeIntInput,
  parsePositiveIntInput,
  parsePositiveSecondsInput,
} from "@/lib/economyV2DebugInputs";
import {
  deriveExcessLiveFields,
  V2_EXCESS_PRESET_MAX,
} from "@/lib/excessEconomyDerive";
import { debugExcessSecondsMissingFromCells } from "@/lib/debugExcessCellStage";
import {
  formatExcessElapsedReadout,
  isMetelkaMaxGamePreset,
  METELKA_MAX_PRESET_FINANCE_HINT,
  METELKA_MAX_PRESET_STATUS,
  previewMetelkaDebugReward,
} from "@/lib/metelkaDebugRewardPreview";
import {
  adoptMetelkaFinancialLiveMs,
  freezeMetelkaFinancialLive,
  readMetelkaFinancialLiveMs,
  resetMetelkaFinancialLive,
} from "@/lib/metelkaFinancialLive";
import { formatRub } from "@/lib/engine";
import { formatEnergyOriginLedgerLines } from "@/lib/energyOrigin";
import { clearPersistedEconomyClocks } from "@/lib/persistedEconomyClocks";
import {
  isIsoGridVisible,
  setIsoGridVisible,
  subscribeIsoGridVisible,
} from "@/lib/isoGridDebug";
import {
  isIsoActiveGridVisible,
  setIsoActiveGridVisible,
  subscribeIsoActiveGridVisible,
} from "@/lib/isoActiveZoneDebug";
import { activeZoneStats } from "@/lib/isoActiveZone";
import {
  getDebugPanelOpen,
  requestDebugPanelOpen,
  setDebugPanelOpen,
  subscribeDebugPanelOpen,
} from "@/lib/debugPanelChrome";

const BASE = "/api";

/** Wipe F5 flask / Metelka / tutorial clocks so a new life starts at 60:00 / 12:00. */
function clearStaleWaitClockBeforeAccountWipe() {
  clearPersistedEconomyClocks();
}

async function apiReq(path: string, method = "GET", body?: object) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return res.json();
}

const S = {
  panel: {
    display: "flex",
    flexDirection: "column-reverse",
    alignItems: "flex-end",
    gap: 6,
    fontFamily: '"Segoe UI", system-ui, sans-serif',
    pointerEvents: "auto",
    maxWidth: "calc(100% - 2 * var(--hud-inset, 12px))",
  } as React.CSSProperties,
  body: {
    background: "rgba(255, 248, 236, 0.96)",
    border: "1px solid rgba(196, 154, 74, 0.55)",
    borderRadius: 12,
    padding: "0 8px 8px",
    width: "min(280px, calc(100cqi - 2 * var(--hud-inset, 12px) - 4px))",
    maxWidth: "min(280px, calc(100cqi - 2 * var(--hud-inset, 12px) - 4px))",
    minWidth: 0,
    boxSizing: "border-box",
    boxShadow: "0 2px 10px rgba(80, 40, 20, 0.16)",
    color: "#5c3a1a",
    overflowY: "auto",
    overflowX: "hidden",
    scrollbarWidth: "thin",
  } as React.CSSProperties,
  header: {
    position: "sticky",
    top: 0,
    zIndex: 2,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    margin: "0 -8px 4px",
    padding: "6px 8px",
    background: "rgba(255, 248, 236, 0.98)",
    borderBottom: "1px solid rgba(196, 154, 74, 0.4)",
  } as React.CSSProperties,
  headerTitle: {
    color: "#5c3a1a",
    fontSize: "0.78rem",
    fontWeight: 800,
    letterSpacing: "0.01em",
  } as React.CSSProperties,
  headerBtn: {
    background: "rgba(255, 236, 210, 0.95)",
    color: "#5c3a1a",
    border: "1px solid rgba(92, 58, 26, 0.22)",
    borderRadius: 6,
    padding: "2px 8px",
    fontSize: "0.72rem",
    fontWeight: 800,
    lineHeight: 1.2,
    cursor: "pointer",
    fontFamily: "inherit",
  } as React.CSSProperties,
  section: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    padding: "6px 0",
    borderTop: "1px solid rgba(196, 154, 74, 0.35)",
    minWidth: 0,
  } as React.CSSProperties,
  sectionTitle: {
    color: "#6b4e32",
    fontSize: "0.66rem",
    fontWeight: 800,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    margin: "0 0 2px",
  } as React.CSSProperties,
  value: { color: "#5c3a1a", fontSize: "0.68rem", marginBottom: 0, lineHeight: 1.35 } as React.CSSProperties,
  blockNote: {
    margin: 0,
    maxWidth: 220,
    padding: "6px 8px",
    borderRadius: 8,
    background: "rgba(255, 248, 236, 0.96)",
    border: "1px solid rgba(196, 154, 74, 0.55)",
    color: "#5c3a1a",
    fontSize: "0.72rem",
    fontWeight: 700,
    lineHeight: 1.3,
  } as React.CSSProperties,
  valueLabel: { color: "#5c3a1a", fontWeight: 700 } as React.CSSProperties,
  statRow: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
    minWidth: 0,
    color: "#5c3a1a",
    fontSize: "0.68rem",
    lineHeight: 1.35,
  } as React.CSSProperties,
  statValue: {
    color: "#5c3a1a",
    fontWeight: 800,
    fontVariantNumeric: "tabular-nums",
    textAlign: "right",
    flexShrink: 0,
  } as React.CSSProperties,
  /** Same beige ink as the HUD wrench / rating gears. */
  v3Text: {
    color: "#5c3a1a",
    fontSize: "0.68rem",
    marginBottom: 2,
    lineHeight: 1.35,
    overflowWrap: "anywhere",
  } as React.CSSProperties,
  v3Heading: {
    color: "#5c3a1a",
    fontSize: "0.66rem",
    fontWeight: 700,
    marginBottom: 2,
  } as React.CSSProperties,
  v2Block: { marginTop: 0 } as React.CSSProperties,
  btns: { display: "flex", flexDirection: "column" as const, gap: 3, minWidth: 0 } as React.CSSProperties,
  btn: { background: "rgba(255, 236, 210, 0.95)", color: "#5c3a1a", border: "1px solid rgba(92, 58, 26, 0.22)", borderRadius: 6, padding: "4px 6px", fontSize: "0.66rem", fontWeight: 700, cursor: "pointer", textAlign: "center" as const, fontFamily: "inherit", whiteSpace: "normal" as const, lineHeight: 1.25, boxSizing: "border-box" as const, maxWidth: "100%" } as React.CSSProperties,
  btnDanger: { color: "#8b3a1a", borderColor: "rgba(139, 58, 26, 0.45)", background: "rgba(255, 228, 210, 0.95)" } as React.CSSProperties,
  wrap: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 3, marginTop: 2 } as React.CSSProperties,
  quick: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(46px, 1fr))", gap: 3, marginTop: 2, minWidth: 0 } as React.CSSProperties,
  row: { display: "flex", gap: 4, alignItems: "center", minWidth: 0 } as React.CSSProperties,
  input: { width: "100%", flex: 1, minWidth: 0, fontFamily: "inherit", fontSize: "0.72rem", padding: "4px 6px", border: "1px solid rgba(196, 154, 74, 0.55)", borderRadius: 6, outline: "none", background: "#fffdf7", color: "#5c3a1a", boxSizing: "border-box" as const } as React.CSSProperties,
  error: { color: "#8b3a1a", fontSize: "0.6rem", lineHeight: 1.3, marginTop: 3, overflowWrap: "anywhere" } as React.CSSProperties,
  confirm: { display: "flex", flexDirection: "column" as const, gap: 6, border: "1px solid rgba(139, 58, 26, 0.45)", borderRadius: 8, padding: 8, background: "rgba(255, 236, 220, 0.95)" } as React.CSSProperties,
  confirmText: { color: "#8b3a1a", fontSize: "0.63rem", lineHeight: 1.4, margin: 0 } as React.CSSProperties,
  confirmBtns: { display: "flex", gap: 4 } as React.CSSProperties,
  checkRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    margin: 0,
    color: "#5c3a1a",
    fontSize: "0.68rem",
    fontWeight: 700,
    cursor: "pointer",
  } as React.CSSProperties,
  cellHead: {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: 1,
    width: "100%",
    margin: 0,
    padding: "4px 6px",
    borderRadius: 6,
    border: "1px solid rgba(196, 154, 74, 0.4)",
    background: "rgba(255, 252, 245, 0.9)",
    color: "#5c3a1a",
    font: "inherit",
    fontSize: "0.66rem",
    textAlign: "left",
    cursor: "pointer",
  } as React.CSSProperties,
  cellBody: {
    padding: "2px 6px 4px",
    color: "#5c3a1a",
    fontSize: "0.62rem",
    lineHeight: 1.35,
    overflowWrap: "anywhere",
  } as React.CSSProperties,
  dangerZone: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    marginTop: 4,
    paddingTop: 6,
    borderTop: "1px dashed rgba(139, 58, 26, 0.4)",
  } as React.CSSProperties,
};

function formatApiError(e: unknown): string {
  const anyErr = e as { status?: number; message?: string; code?: string };
  const status = anyErr?.status != null ? `код ${anyErr.status}` : "ошибка";
  const msg = anyErr?.message ? String(anyErr.message) : "запрос не удался";
  return `${status}: ${msg}`;
}

/** Stable outside DevWidget — nested function components remount inputs on every keystroke. */
function DevBtn({ danger, flex, fill, onClick, children, disabled }: {
  danger?: boolean; flex?: boolean; fill?: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      style={{
        ...S.btn,
        ...(danger ? S.btnDanger : {}),
        ...(flex ? { flex: 1, textAlign: "center" as const } : {}),
        ...(fill ? { width: "100%", minWidth: 0, padding: "4px 2px" } : {}),
        opacity: disabled ? 0.45 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function DevRow({ value, onChange, placeholder, onEnter, label, disabled }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  onEnter: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div style={S.row}>
      <input
        style={S.input}
        type="number"
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => e.key === "Enter" && onEnter()}
      />
      <DevBtn onClick={onEnter} disabled={disabled}>{label}</DevBtn>
    </div>
  );
}

function EconomyV2Block({ rewards }: { rewards?: React.ReactNode }) {
  const snap = useSyncExternalStore(
    subscribeEconomyV2DebugSnapshot,
    readEconomyV2DebugSnapshot,
    readEconomyV2DebugSnapshot,
  );

  const [energyInput, setEnergyInput] = useState("");
  const [rootsInput, setRootsInput] = useState("");
  const [excessSecondsInput, setExcessSecondsInput] = useState("5");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [v3Error, setV3Error] = useState<string | null>(null);
  const [openCells, setOpenCells] = useState<{
    water?: boolean;
    sun?: boolean;
    fertilizer?: boolean;
  }>({});

  const busy = busyKey != null;
  const energyAdd = parsePositiveSecondsInput(energyInput);
  const rootsAdd = parsePositiveIntInput(rootsInput);
  const excessDelta = (() => {
    const n = parseNonNegativeIntInput(excessSecondsInput);
    if (n == null) return null;
    if (n < 1 || n > V2_EXCESS_PRESET_MAX) return null;
    return n;
  })();
  const liveFromLedger = deriveExcessLiveFields(snap.excessSeconds);
  const livePreset =
    snap.excessPresetSeconds ?? liveFromLedger.excessPresetSeconds;
  const [nowTick, setNowTick] = useState(() => Date.now());
  // Continuous financial clock while minting — never uses generation.anchorAt
  // (transfer resets that wait-clock and used to roll the readout back to ~5s).
  const mayLiveProjectFinancial = snap.excessFinancialMinting === true;
  useEffect(() => {
    if (!mayLiveProjectFinancial) return;
    // Align with GamePage: refresh often enough that 1s finance ↔ 11:59 flask
    // stay in sync (1s interval caused a 1–3s skew vs the flask now-tick).
    const id = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [mayLiveProjectFinancial, snap.excessElapsedMs]);
  const liveExcessElapsedMs = readMetelkaFinancialLiveMs({
    serverElapsedMs: snap.excessElapsedMs,
    minting: mayLiveProjectFinancial,
    nowMs: nowTick,
  });
  const rewardPreview = previewMetelkaDebugReward({
    capital: snap.capital,
    excessSeconds: snap.excessSeconds,
    excessElapsedMs: liveExcessElapsedMs,
  });

  async function run(key: string, fn: () => Promise<void>) {
    if (busyKey != null) return;
    setBusyKey(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(formatApiError(e));
    } finally {
      setBusyKey(null);
    }
  }

  function addEnergy() {
    const n = parsePositiveSecondsInput(energyInput);
    if (n == null) return;
    void run("eadd", async () => {
      const bridge = getEconomyV2DebugBridge();
      if (!bridge) throw new Error("отладка экономики не готова");
      const res = await api.debugEconomyV2Energy({ deltaSeconds: n });
      if (!res.game.v2Roots) {
        throw new Error("в ответе нет данных экономики");
      }
      bridge.onEnergyApplied({
        v2EnergySeconds: res.game.v2EnergySeconds,
        v2EnergyAnchorAt: res.game.v2EnergyAnchorAt,
        lastSessionTime: res.game.lastSessionTime,
        missedSessions: res.game.missedSessions,
        v2Roots: normalizeV2Roots(res.game.v2Roots),
      });
      setEnergyInput("");
    });
  }

  function resetEnergy() {
    void run("ereset", async () => {
      const bridge = getEconomyV2DebugBridge();
      if (!bridge) throw new Error("отладка экономики не готова");
      const res = await api.debugEconomyV2Energy({ setSeconds: 0 });
      if (!res.game.v2Roots) {
        throw new Error("в ответе нет данных экономики");
      }
      bridge.onEnergyApplied({
        v2EnergySeconds: res.game.v2EnergySeconds,
        v2EnergyAnchorAt: res.game.v2EnergyAnchorAt,
        lastSessionTime: res.game.lastSessionTime,
        missedSessions: res.game.missedSessions,
        v2Roots: normalizeV2Roots(res.game.v2Roots),
      });
      setEnergyInput("");
    });
  }

  function addRoots() {
    const n = parsePositiveIntInput(rootsInput);
    if (n == null) return;
    void run("radd", async () => {
      const bridge = getEconomyV2DebugBridge();
      if (!bridge) throw new Error("отладка экономики не готова");
      const res = await api.debugEconomyV2Roots({ action: "add", count: n });
      bridge.onRootsApplied({
        v2Roots: normalizeV2Roots(res.roots ?? res.game.v2Roots),
        v2EnergySeconds: res.energySeconds,
        v2EnergyAnchorAt: res.anchorAt,
      });
      setRootsInput("");
    });
  }

  function resetRoots() {
    void run("rreset", async () => {
      const bridge = getEconomyV2DebugBridge();
      if (!bridge) throw new Error("отладка экономики не готова");
      const res = await api.debugEconomyV2Roots({ action: "reset" });
      bridge.onRootsApplied({
        v2Roots: normalizeV2Roots(res.roots ?? res.game.v2Roots),
        v2EnergySeconds: res.energySeconds,
        v2EnergyAnchorAt: res.anchorAt,
      });
      setRootsInput("");
    });
  }

  function applyExcessResponse(res: {
    /** Production financial t_excess from debug endpoint — prefer over nested. */
    excessElapsedMs?: number;
    excess?: Parameters<typeof normalizeV2Excess>[0];
    v3Roots?: unknown;
    game?: {
      v2Excess?: Parameters<typeof normalizeV2Excess>[0];
      v3Roots?: unknown;
    };
  }) {
    const bridge = getEconomyV2DebugBridge();
    if (!bridge) throw new Error("отладка экономики не готова");
    const v3Raw = res.v3Roots ?? res.game?.v3Roots;
    if (v3Raw != null) {
      applyV3Snapshot(v3Raw);
    }
    const normalized = normalizeV2Excess(res.excess ?? res.game?.v2Excess);
    const topLevelMs = Number(res.excessElapsedMs);
    // Same field finish uses: never invent from preset T.
    const excessElapsedMs =
      Number.isFinite(topLevelMs) && topLevelMs >= 0
        ? topLevelMs
        : normalized.excessElapsedMs;
    bridge.onExcessApplied({
      v2Excess: { ...normalized, excessElapsedMs },
    });
  }

  function addExcessPresetSeconds(delta?: number) {
    const n = delta ?? excessDelta;
    if (n == null) return;
    const beforeSeconds = snap.excessSeconds;
    const beforeElapsedMs = liveExcessElapsedMs;
    void run(`xaddpreset-${n}`, async () => {
      const bridge = getEconomyV2DebugBridge();
      const res = await api.debugEconomyV2Excess({
        action: "addPresetSeconds",
        seconds: n,
      });
      // Fills roots to capacity + adds N ledger seconds (backend invariant).
      applyExcessResponse(res);
      // Live clock rejects multi-minute server jumps (PIN_SERVER_JUMP) — force
      // adopt so «Добавить» / +1ч…+5ч update «Финансовое время» immediately.
      const nextMs = Math.max(
        0,
        Number(
          res.excessElapsedMs ??
            res.excess?.excessElapsedMs ??
            res.game?.v2Excess?.excessElapsedMs,
        ) || 0,
      );
      adoptMetelkaFinancialLiveMs(nextMs, Date.now(), true, { force: true });
      const afterSeconds = Number(
        res.excess?.excessSeconds ?? res.game?.v2Excess?.excessSeconds,
      );
      const missing = debugExcessSecondsMissingFromCells({
        beforeSeconds,
        afterSeconds: Number.isFinite(afterSeconds) ? afterSeconds : beforeSeconds,
        beforeElapsedMs,
        afterElapsedMs: nextMs,
        addedSeconds: n,
      });
      // Cells first. The progress bar moves only when the player collects.
      bridge?.onDebugExcessCellsAdded?.(missing);
      setExcessSecondsInput(String(n));
    });
  }

  function resetExcess() {
    void run("xreset", async () => {
      const bridge = getEconomyV2DebugBridge();
      const res = await api.debugEconomyV2Excess({ action: "reset" });
      resetMetelkaFinancialLive();
      applyExcessResponse(res);
      bridge?.onDebugExcessCellsReset?.();
      setExcessSecondsInput("5");
    });
  }

  async function runV3(key: string, fn: () => Promise<void>) {
    if (busyKey != null) return;
    setBusyKey(key);
    setV3Error(null);
    try {
      await fn();
    } catch (e) {
      setV3Error(formatApiError(e));
    } finally {
      setBusyKey(null);
    }
  }

  function applyV3Snapshot(raw: unknown) {
    const bridge = getEconomyV2DebugBridge();
    if (!bridge) throw new Error("отладка экономики не готова");
    const normalized = normalizeEconomyV3RootsSnapshot(raw);
    if (!normalized) throw new Error("ответ сервера без снимка ячеек");
    bridge.onV3RootsApplied(normalized);
  }

  function addV3EnergyOrigin(
    action: "addFreeEnergy" | "addBackedEnergy",
    kind: "water" | "sun" | "fertilizer",
  ) {
    void runV3(`v3orig-${action}-${kind}`, async () => {
      const res = await api.debugEconomyV3EnergyOrigin({
        action,
        kind,
        seconds: 1,
      });
      applyV3Snapshot(res.v3Roots ?? res.game?.v3Roots);
    });
  }

  function originLines(kind: "water" | "sun" | "fertilizer") {
    const origin = snap.v3?.origins?.[kind];
    const lines = formatEnergyOriginLedgerLines(origin);
    const total = (origin?.freeSeconds ?? 0) + (origin?.backedSeconds ?? 0);
    return { origin, lines, total };
  }

  function toggleCell(kind: "water" | "sun" | "fertilizer") {
    setOpenCells((prev) => ({ ...prev, [kind]: !prev[kind] }));
  }

  function fillV3RootsToCapacity() {
    void runV3("v3fillr", async () => {
      const bridge = getEconomyV2DebugBridge();
      if (!bridge) throw new Error("отладка экономики не готова");
      const serverHistoryMs = Math.max(0, Number(snap.excessElapsedMs) || 0);
      // Freeze first — safe even after Care/gold pause (no idle dump).
      const frozenLiveMs = freezeMetelkaFinancialLive();
      // Continue from whichever is ahead: DB ledger or live clock (DB may lag).
      const continueFromMs = Math.max(serverHistoryMs, frozenLiveMs);
      const res = await api.debugEconomyV3Roots({
        action: "fillToCapacity",
        roots: true,
        reserves: false,
        ...(continueFromMs > 0
          ? { clientExcessElapsedMs: continueFromMs }
          : {}),
      });
      bumpEconomyV2ExcessDebugMutationSeq();
      if (res.excess != null || res.game?.v2Excess != null) {
        const serverMs = Math.max(
          0,
          Number(
            res.excess?.excessElapsedMs ??
              res.game?.v2Excess?.excessElapsedMs ??
              res.excessElapsedMs,
          ) || 0,
        );
        // Never go below the pre-fill accumulation.
        const pinnedMs = Math.max(continueFromMs, serverMs);
        applyExcessResponse({
          ...res,
          excessElapsedMs: pinnedMs,
          excess: res.excess
            ? { ...res.excess, excessElapsedMs: pinnedMs }
            : res.excess,
          game: res.game
            ? {
                ...res.game,
                v2Excess: res.game.v2Excess
                  ? { ...res.game.v2Excess, excessElapsedMs: pinnedMs }
                  : res.game.v2Excess,
              }
            : res.game,
        });
        adoptMetelkaFinancialLiveMs(pinnedMs, Date.now(), true, {
          force: true,
        });
      } else {
        adoptMetelkaFinancialLiveMs(continueFromMs, Date.now(), true, {
          force: true,
        });
      }
      applyV3Snapshot(res.v3Roots ?? res.game?.v3Roots);
      bumpEconomyV2ExcessDebugMutationSeq();
    });
  }

  const v3Cap =
    typeof snap.v3?.effectivePresetSeconds === "number" &&
    Number.isFinite(snap.v3.effectivePresetSeconds) &&
    snap.v3.effectivePresetSeconds > 0
      ? snap.v3.effectivePresetSeconds
      : 0;
  const v3VisitDay =
    typeof snap.v3?.currentVisitDay === "number" ? snap.v3.currentVisitDay : null;
  const v3Bonus =
    typeof snap.v3?.activeDailyBonusSeconds === "number"
      ? snap.v3.activeDailyBonusSeconds
      : null;

  const v3StatusLines: string[] = [];
  if (snap.v3?.enabled === true) {
    if (snap.v3.frozen) v3StatusLines.push("Ячейки заморожены");
    else if (snap.v3.accumulating) v3StatusLines.push("Ячейки накапливаются");
    if (snap.v3.careCycleStatus != null) v3StatusLines.push("Уход активен");
    if (snap.v3.rootsFull) v3StatusLines.push("Ячейки заполнены");
    if (snap.v3.metelkaRequired) v3StatusLines.push("Нужна Метёлка");
    if (snap.v3.ordinaryFull) v3StatusLines.push("Обычные запасы заполнены");
    if (snap.v3.generatingExcess) v3StatusLines.push("Накапливается избыток");
    if (snap.v3.excessAvailable) v3StatusLines.push("Избыток доступен");
    if (v3StatusLines.length === 0) v3StatusLines.push("Система готова");
  }

  return (
    <div data-debug-section={snap.v3?.enabled === true ? "economy-v3" : "economy-v2"}>
      {snap.v3?.enabled !== true && (
      <div data-v2-debug="energy" data-v2-layout="compact" style={S.section}>
        <div style={S.sectionTitle}>Банк</div>
        <div style={S.statRow} data-v2-energy-value="true">
          {(() => {
            const p = formatBankDebugParts(snap.energySeconds);
            return (
              <>
                <span style={S.valueLabel}>{p.label}:</span>
                <span style={S.statValue}>{p.value}</span>
              </>
            );
          })()}
        </div>
        <div style={S.row} data-v2-energy-row="true">
          <input
            style={S.input}
            type="number"
            min={0}
            step="any"
            value={energyInput}
            placeholder="сек"
            disabled={busy}
            data-v2-energy-input="true"
            onChange={(e) => setEnergyInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addEnergy()}
          />
          <DevBtn disabled={busy || energyAdd == null} onClick={addEnergy}>
            {busyKey === "eadd" ? "…" : "Добавить"}
          </DevBtn>
        </div>
        <DevBtn disabled={busy} onClick={resetEnergy}>
          {busyKey === "ereset" ? "…" : "Сбросить банк"}
        </DevBtn>
      </div>
      )}

      {snap.v3?.enabled !== true && (
      <div data-v2-debug="roots" data-v2-layout="compact" style={S.section}>
        <div style={S.sectionTitle}>Секции</div>
        <div style={S.statRow} data-v2-roots-value="true">
          {(() => {
            const p = formatRootsDebugParts(snap.readyCount);
            return (
              <>
                <span style={S.valueLabel}>{p.label}:</span>
                <span style={S.statValue}>{p.value}</span>
              </>
            );
          })()}
        </div>
        <div style={S.row} data-v2-roots-row="true">
          <input
            style={S.input}
            type="number"
            min={1}
            step={1}
            value={rootsInput}
            placeholder="секции"
            disabled={busy}
            data-v2-roots-input="true"
            onChange={(e) => setRootsInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addRoots()}
          />
          <DevBtn disabled={busy || rootsAdd == null} onClick={addRoots}>
            {busyKey === "radd" ? "…" : "Добавить"}
          </DevBtn>
        </div>
        <DevBtn disabled={busy} onClick={resetRoots}>
          {busyKey === "rreset" ? "…" : "Сбросить секции"}
        </DevBtn>
      </div>
      )}

      <div data-v2-debug="excess" data-v2-layout="compact" style={S.section}>
        <div style={S.sectionTitle}>Избыток</div>
        {snap.sessionActive ? (
          <div
            data-v2-excess-session-warn="true"
            style={{ ...S.error, marginBottom: 4 }}
          >
            Сессия активна: замороженный пресет
            {snap.sessionPresetSeconds ?? "?"} — добавление сбросит её.
          </div>
        ) : null}
        <div style={S.statRow} data-v2-excess-preset-value="true">
          <span>Текущий пресет:</span>
          <span style={S.statValue}>{livePreset} сек</span>
        </div>
        <div style={S.v3Heading} data-v2-excess-add-heading="true">
          Добавить секунды избытка
        </div>
        <div style={S.row} data-v2-excess-add-row="true">
          <input
            style={S.input}
            type="number"
            min={1}
            max={V2_EXCESS_PRESET_MAX}
            step={1}
            value={excessSecondsInput}
            placeholder="1–25"
            disabled={busy}
            data-v2-excess-add-input="true"
            onChange={(e) => setExcessSecondsInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addExcessPresetSeconds()}
          />
          <DevBtn
            disabled={busy || excessDelta == null}
            onClick={() => addExcessPresetSeconds()}
          >
            {busyKey?.startsWith("xaddpreset-") ? "…" : "Добавить"}
          </DevBtn>
        </div>
        <div style={S.quick} data-v2-excess-add-quick="true">
          {[
            { label: "+1ч", seconds: 5 },
            { label: "+2ч", seconds: 10 },
            { label: "+3ч", seconds: 15 },
            { label: "+4ч", seconds: 20 },
            { label: "+5ч", seconds: 25 },
          ].map(({ label, seconds: n }) => (
            <DevBtn
              key={n}
              fill
              disabled={busy}
              onClick={() => addExcessPresetSeconds(n)}
            >
              {busyKey === `xaddpreset-${n}` ? "…" : label}
            </DevBtn>
          ))}
        </div>
        <div style={S.v3Text} data-v2-excess-readout="true">
          <div data-v2-excess-elapsed-value="true" style={S.statRow}>
            <span>Финансовое время:</span>
            <span style={S.statValue}>
              {formatExcessElapsedReadout(liveExcessElapsedMs)}
            </span>
          </div>
          {isMetelkaMaxGamePreset(livePreset) ? (
            <div
              data-v2-excess-max-preset="true"
              style={{ marginTop: 4, lineHeight: 1.35 }}
            >
              <div>Статус: {METELKA_MAX_PRESET_STATUS}</div>
              <div style={{ marginTop: 2, opacity: 0.9 }}>
                {METELKA_MAX_PRESET_FINANCE_HINT}
              </div>
            </div>
          ) : null}
          <div data-v2-excess-reward-preview="true" style={{ marginTop: 4 }}>
            Прогноз награды: {formatRub(rewardPreview.skill0Total)}
            <div style={{ marginTop: 2 }}>Ставки навыков</div>
            <div style={S.statRow}>
              <span>Навык 0%</span>
              <span style={S.statValue}>{formatRub(rewardPreview.skill0Total)}</span>
            </div>
            <div style={S.statRow}>
              <span>Навык 100%</span>
              <span style={S.statValue}>{formatRub(rewardPreview.skill1Total)}</span>
            </div>
          </div>
        </div>
        {rewardPreview.warning ? (
          <div
            data-v2-excess-reward-warn="true"
            style={{ ...S.error, marginTop: 4 }}
          >
            {rewardPreview.warning}
          </div>
        ) : null}
        {error ? (
          <div
            data-debug-error="true"
            data-v2-excess-error="true"
            style={{ ...S.error, marginTop: 4 }}
          >
            {error}
          </div>
        ) : null}
        <DevBtn disabled={busy} onClick={resetExcess}>
          {busyKey === "xreset" ? "…" : "Сбросить избыток"}
        </DevBtn>
      </div>

      {snap.v3?.enabled !== true ? (
        <div style={S.section}>
          <div style={S.sectionTitle}>Запасы и награды</div>
          {rewards}
        </div>
      ) : null}

      {snap.v3?.enabled === true && (
        <div
          data-v3-debug="roots-readout"
          data-v3-enabled="true"
          data-v3-debug-controls="true"
          style={S.section}
        >
          <div style={S.sectionTitle}>Ячейки энергии</div>
          <div style={S.v3Text}>
            Вместимость = {v3Cap} сек
            {v3VisitDay != null ? ` · день ${v3VisitDay}` : ""}
            {v3Bonus != null ? ` · бонус +${v3Bonus}` : ""}
          </div>
          <DevBtn disabled={busy} onClick={fillV3RootsToCapacity}>
            {busyKey === "v3fillr" ? "…" : "Заполнить ячейки"}
          </DevBtn>
          {(() => {
            const o = originLines("water");
            const opened = openCells.water === true;
            return (
              <div>
                <button
                  type="button"
                  style={S.cellHead}
                  aria-expanded={opened}
                  onClick={() => toggleCell("water")}
                >
                  <span>Ячейки завода: {snap.v3?.waterRootSeconds} сек</span>
                  <span style={S.statRow}>
                    <span>энергия всего: {o.total}</span>
                    <span>{opened ? "скрыть" : "подробнее"}</span>
                  </span>
                </button>
                {opened ? (
                  <div data-v3-debug-origin="water" style={S.cellBody}>
                    {o.origin ? (
                      <div>
                        свободная {o.origin.freeSeconds} · с капиталом {o.origin.backedSeconds}
                      </div>
                    ) : null}
                    {snap.v3?.farmK ? (
                      <div>Капитал: {snap.v3.farmK.water}</div>
                    ) : null}
                    {o.lines.map((line) => (
                      <div key={line}>{line}</div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })()}
          {(() => {
            const o = originLines("sun");
            const opened = openCells.sun === true;
            return (
              <div>
                <button
                  type="button"
                  style={S.cellHead}
                  aria-expanded={opened}
                  onClick={() => toggleCell("sun")}
                >
                  <span>Ячейки яблони: {snap.v3?.sunRootSeconds} сек</span>
                  <span style={S.statRow}>
                    <span>энергия всего: {o.total}</span>
                    <span>{opened ? "скрыть" : "подробнее"}</span>
                  </span>
                </button>
                {opened ? (
                  <div data-v3-debug-origin="sun" style={S.cellBody}>
                    {o.origin ? (
                      <div>
                        свободная {o.origin.freeSeconds} · с капиталом {o.origin.backedSeconds}
                      </div>
                    ) : null}
                    {snap.v3?.farmK ? (
                      <div>Капитал: {snap.v3.farmK.sun}</div>
                    ) : null}
                    {o.lines.map((line) => (
                      <div key={line}>{line}</div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })()}
          {(() => {
            const o = originLines("fertilizer");
            const opened = openCells.fertilizer === true;
            return (
              <div>
                <button
                  type="button"
                  style={S.cellHead}
                  aria-expanded={opened}
                  onClick={() => toggleCell("fertilizer")}
                >
                  <span>Ячейки склада: {snap.v3?.fertilizerRootSeconds} сек</span>
                  <span style={S.statRow}>
                    <span>энергия всего: {o.total}</span>
                    <span>{opened ? "скрыть" : "подробнее"}</span>
                  </span>
                </button>
                {opened ? (
                  <div data-v3-debug-origin="fertilizer" style={S.cellBody}>
                    {o.origin ? (
                      <div>
                        свободная {o.origin.freeSeconds} · с капиталом {o.origin.backedSeconds}
                      </div>
                    ) : null}
                    {snap.v3?.farmK ? (
                      <div>Капитал: {snap.v3.farmK.fertilizer}</div>
                    ) : null}
                    {o.lines.map((line) => (
                      <div key={line}>{line}</div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })()}

          <div style={{ ...S.sectionTitle, marginTop: 6 }}>Управление энергией</div>
          <div data-v3-debug-origin-free="true">
            <div style={S.v3Heading}>Добавить энергию без капитала</div>
            <div style={S.wrap}>
              <DevBtn
                fill
                disabled={busy}
                onClick={() => addV3EnergyOrigin("addFreeEnergy", "water")}
              >
                {busyKey === "v3orig-addFreeEnergy-water" ? "…" : "Завод"}
              </DevBtn>
              <DevBtn
                fill
                disabled={busy}
                onClick={() => addV3EnergyOrigin("addFreeEnergy", "sun")}
              >
                {busyKey === "v3orig-addFreeEnergy-sun" ? "…" : "Яблоня"}
              </DevBtn>
              <DevBtn
                fill
                disabled={busy}
                onClick={() => addV3EnergyOrigin("addFreeEnergy", "fertilizer")}
              >
                {busyKey === "v3orig-addFreeEnergy-fertilizer" ? "…" : "Склад"}
              </DevBtn>
            </div>
          </div>

          <div data-v3-debug-origin-backed="true" style={{ marginTop: 6 }}>
            <div style={S.v3Heading}>Добавить энергию с капиталом</div>
            <div style={{ ...S.v3Text, opacity: 0.85, marginBottom: 2 }}>
              К завода {snap.v3.farmK?.water ?? 0} · яблоня {snap.v3.farmK?.sun ?? 0} · склад {snap.v3.farmK?.fertilizer ?? 0}
            </div>
            <div style={S.wrap}>
              <DevBtn
                fill
                disabled={busy || !(snap.v3.farmK?.water > 0)}
                onClick={() => addV3EnergyOrigin("addBackedEnergy", "water")}
              >
                {busyKey === "v3orig-addBackedEnergy-water" ? "…" : "Завод"}
              </DevBtn>
              <DevBtn
                fill
                disabled={busy || !(snap.v3.farmK?.sun > 0)}
                onClick={() => addV3EnergyOrigin("addBackedEnergy", "sun")}
              >
                {busyKey === "v3orig-addBackedEnergy-sun" ? "…" : "Яблоня"}
              </DevBtn>
              <DevBtn
                fill
                disabled={busy || !(snap.v3.farmK?.fertilizer > 0)}
                onClick={() => addV3EnergyOrigin("addBackedEnergy", "fertilizer")}
              >
                {busyKey === "v3orig-addBackedEnergy-fertilizer" ? "…" : "Склад"}
              </DevBtn>
            </div>
          </div>

          <div style={{ ...S.sectionTitle, marginTop: 6 }}>Запасы и награды</div>
          <div style={S.v3Heading}>Запасы</div>
          <div style={S.statRow}>
            <span>Ячейки энергии завода:</span>
            <span style={S.statValue}>{snap.v3.waterReserveSeconds} сек</span>
          </div>
          <div style={S.statRow}>
            <span>Ячейки энергии яблони:</span>
            <span style={S.statValue}>{snap.v3.sunReserveSeconds} сек</span>
          </div>
          <div style={S.statRow}>
            <span>Ячейки энергии склада:</span>
            <span style={S.statValue}>{snap.v3.fertilizerReserveSeconds} сек</span>
          </div>
          <div style={{ ...S.v3Text, marginTop: 2, opacity: 0.85 }}>
            Запасы заполняются только через перенос из ячеек энергии.
          </div>

          <div data-v3-debug-status="true" style={{ marginTop: 4 }}>
            {v3StatusLines.map((line) => (
              <div
                key={line}
                style={S.v3Text}
                data-v3-debug-excess-gate={
                  line === "Ячейки заполнены" ||
                  line === "Нужна Метёлка" ||
                  line === "Обычные запасы заполнены" ||
                  line === "Накапливается избыток" ||
                  line === "Избыток доступен"
                    ? "true"
                    : undefined
                }
              >
                {line}
              </div>
            ))}
          </div>
          {v3Error && (
            <div data-v3-debug-error="true" style={S.error}>
              {v3Error}
            </div>
          )}
          {rewards}
        </div>
      )}
    </div>
  );
}
function IsoGridToggle() {
  const visible = useSyncExternalStore(
    subscribeIsoGridVisible,
    isIsoGridVisible,
    isIsoGridVisible,
  );
  return (
    <label data-debug-iso-grid="true" style={S.checkRow}>
      <input
        type="checkbox"
        checked={visible}
        onChange={(e) => setIsoGridVisible(e.target.checked)}
        style={{ margin: 0 }}
      />
      Сетка
    </label>
  );
}

function ActiveGridToggle() {
  const visible = useSyncExternalStore(
    subscribeIsoActiveGridVisible,
    isIsoActiveGridVisible,
    isIsoActiveGridVisible,
  );
  const stats = activeZoneStats();
  return (
    <div data-debug-active-grid="true">
      <label style={S.checkRow}>
        <input
          type="checkbox"
          checked={visible}
          onChange={(e) => setIsoActiveGridVisible(e.target.checked)}
          style={{ margin: 0 }}
        />
        Активная зона
      </label>
      <div style={S.statRow}>
        <span style={S.valueLabel}>Активные ячейки:</span>
        <span style={S.statValue}>{stats.active}</span>
      </div>
      <div style={S.statRow}>
        <span style={S.valueLabel}>Неактивные ячейки:</span>
        <span style={S.statValue}>{stats.inactive}</span>
      </div>
    </div>
  );
}

function DevWidget() {
  const open = useSyncExternalStore(
    subscribeDebugPanelOpen,
    getDebugPanelOpen,
    getDebugPanelOpen,
  );
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [xpInput, setXpInput] = useState("");
  const [mmInput, setMmInput] = useState("");
  const [applesInput, setApplesInput] = useState("");

  const reload = () => window.location.reload();

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); }
    catch (e) { console.warn("[Dev]", e); }
    finally { setBusy(false); }
  }

  const closePanel = () => {
    setDebugPanelOpen(false);
    setConfirmDelete(false);
    setBlocked(null);
  };

  const rewards = (
    <>
      <DevRow value={xpInput} onChange={setXpInput} placeholder="опыт" label="+ опыт" disabled={busy}
        onEnter={() => run(async () => {
          const xp = Math.floor(Number(xpInput));
          if (!Number.isFinite(xp)) return;
          const res = await api.debugAddXP(xp);
          const bridge = getEconomyV2DebugBridge();
          if (!bridge?.onPlayerProgressApplied) {
            // Soft-apply unavailable — fall back to hard reload.
            reload();
            return;
          }
          bridge.onPlayerProgressApplied({
            playerXP: res.playerXP,
            playerLevel: res.playerLevel,
          });
          setXpInput("");
        })}
      />
      <DevRow value={mmInput} onChange={setMmInput} placeholder="мм" label="+ мм дереву" disabled={busy}
        onEnter={() => run(async () => { await apiReq("/game/debug/add-mm", "POST", { mm: Number(mmInput) }); reload(); })}
      />
      <DevRow value={applesInput} onChange={setApplesInput} placeholder="яблок" label="+ яблок" disabled={busy}
        onEnter={() => run(async () => {
          const amount = Math.floor(Number(applesInput));
          if (!Number.isFinite(amount)) return;
          const res = await api.debugAddApples(amount);
          const bridge = getEconomyV2DebugBridge();
          if (!bridge?.onApplesApplied) {
            // Soft-apply unavailable — fall back to hard reload.
            reload();
            return;
          }
          bridge.onApplesApplied({ totalApples: res.totalApples });
          setApplesInput("");
        })}
      />
    </>
  );

  return (
    <div style={S.panel} data-dev-panel="true">
      <button
        type="button"
        className="game-gear-btn"
        data-debug-panel-toggle="true"
        aria-label="Отладка"
        title="Отладка"
        aria-pressed={open}
        onClick={() => {
          if (open) {
            closePanel();
            return;
          }
          const decision = requestDebugPanelOpen();
          if (!decision.ok) {
            setBlocked(decision.message);
            return;
          }
          setBlocked(null);
          setConfirmDelete(false);
          setDebugPanelOpen(true);
        }}
      >
        <img className="game-hud-art" src={hudWrenchArtUrl} alt="" draggable={false} />
      </button>
      {blocked ? (
        <p data-debug-panel-block="true" role="status" style={S.blockNote}>
          {blocked}
        </p>
      ) : null}

      {open && (
        <div style={S.body} data-debug-panel-body="true">
          <div style={S.header}>
            <span style={S.headerTitle}>Отладка</span>
            <button
              type="button"
              style={S.headerBtn}
              aria-label="Свернуть отладку"
              onClick={closePanel}
            >
              –
            </button>
          </div>

          <div style={S.section}>
            <div style={S.sectionTitle}>Поле и сетка</div>
            <IsoGridToggle />
            <ActiveGridToggle />
          </div>

          <EconomyV2Block rewards={rewards} />

          <div style={S.section}>
            <div style={S.sectionTitle}>Сервисные действия</div>
            <div style={S.btns}>
              <DevBtn disabled={busy} onClick={() => run(async () => { await apiReq("/game/debug/add-streak-day", "POST"); reload(); })}>Увеличить день</DevBtn>
              <DevBtn disabled={busy} onClick={() => run(async () => { await apiReq("/game/debug/reset-growth", "POST"); reload(); })}>Сброс роста</DevBtn>
              <DevBtn
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    clearStaleWaitClockBeforeAccountWipe();
                    await apiReq("/game/debug/reset-tutorial", "POST");
                    clearStaleWaitClockBeforeAccountWipe();
                    reload();
                  })
                }
              >
                Пропустить обучение
              </DevBtn>
            </div>
            <div style={S.dangerZone}>
              <DevBtn
                danger
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    clearStaleWaitClockBeforeAccountWipe();
                    await apiReq("/game/reset-progress", "DELETE");
                    clearStaleWaitClockBeforeAccountWipe();
                    reload();
                  })
                }
              >
                Сброс аккаунта
              </DevBtn>

              {!confirmDelete ? (
                <DevBtn danger disabled={busy} onClick={() => setConfirmDelete(true)}>Удалить аккаунт</DevBtn>
              ) : (
                <div style={S.confirm}>
                  <p style={S.confirmText}>Вы уверены? Это действие нельзя отменить</p>
                  <div style={S.confirmBtns}>
                    <DevBtn
                      danger
                      flex
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          clearStaleWaitClockBeforeAccountWipe();
                          await apiReq("/game/debug/reset-all", "DELETE");
                          await apiReq("/auth/logout", "POST");
                          reload();
                        })
                      }
                    >
                      Да, удалить
                    </DevBtn>
                    <DevBtn flex disabled={busy} onClick={() => setConfirmDelete(false)}>Отмена</DevBtn>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

if (!import.meta.env.PROD) {
  document.querySelectorAll("[data-dev-panel-host='true']").forEach((node) => {
    node.remove();
  });
  const container = document.createElement("div");
  // Host lives on `.game-area` so the wrench inherits HUD gear size.
  container.setAttribute("data-dev-panel-host", "true");
  container.setAttribute("data-field-debug", "true");
  container.className = "field-debug-host";
  document.body.appendChild(container);
  createRoot(container).render(<DevWidget />);

  const syncDevPanelHost = () => {
    const field = document.querySelector(".game-area");
    if (field) {
      if (container.parentElement !== field) field.appendChild(container);
      container.hidden = false;
      return;
    }
    if (container.parentElement !== document.body) {
      document.body.appendChild(container);
    }
    container.hidden = true;
  };
  syncDevPanelHost();
  new MutationObserver(syncDevPanelHost).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}
