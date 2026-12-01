import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api, type AchievementClaimResult } from "@/lib/api";
import {
  ACHIEVEMENTS,
  findAchievement,
  type AchievementCounts,
  type AchievementDef,
} from "@/lib/achievements";
import {
  ACHIEVEMENT_HUB_SIZE,
  ACHIEVEMENT_MAP_CANVAS,
  ACHIEVEMENT_MAP_CENTER,
  ACHIEVEMENT_NODE_SIZE,
  achievementConditionText,
  achievementDisplayName,
  achievementMapEdges,
  achievementMapNodes,
  achievementMapStatus,
  achievementNodeBadge,
  achievementPredecessorName,
  achievementProgressParts,
  type AchievementMapNode,
  type AchievementMapStatus,
} from "@/lib/achievementMap";
import medalUrl from "@/assets/achievements-medal.webp";
import bookUrl from "@/assets/achievements-book.webp";
import stopwatchUrl from "@/assets/warehouse-stopwatch.webp";
import dropUrl from "@/assets/activity-juice-drop.webp";
import sunUrl from "@/assets/activity-sun-icon.webp";
import gearUrl from "@/assets/warehouse-gear.webp";
import treeUrl from "@/assets/apple-tree-stage1-bare.webp";
import vaultUrl from "@/assets/vault-field.webp";
import warehouseUrl from "@/assets/warehouse-field.webp";
import factoryUrl from "@/assets/factory-field.webp";
import checkUrl from "@/assets/hud-check.webp";
import lockUrl from "@/assets/hud-lock.webp";
import visitClaimHandUrl from "@/assets/visit-claim-hand.webp";

/** Opening view: the node tree is drawn smaller so more of it fits in the frame. */
const ACHIEVEMENT_MAP_SCALE = 0.65;
const ACHIEVEMENT_MAP_VIEW_SIZE = ACHIEVEMENT_MAP_CANVAS * ACHIEVEMENT_MAP_SCALE;

export { ACHIEVEMENTS } from "@/lib/achievements";

const MAP_NODES = achievementMapNodes();
const MAP_EDGES = achievementMapEdges();
const NODE_BY_ID = new Map(MAP_NODES.map((node) => [node.id, node]));
const RING_RADIUS = 15.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const NODE_ART: Record<AchievementDef["family"], string> = {
  tutorial: bookUrl,
  days: stopwatchUrl,
  water: dropUrl,
  sun: sunUrl,
  gear: gearUrl,
  tree: treeUrl,
  warehouse: warehouseUrl,
  factory: factoryUrl,
};

type PanelProps = {
  warehouseUsed?: number;
  warehouseCapacity?: number;
  onClaimed: (result: AchievementClaimResult) => void;
};

function nodeStatusClass(status: AchievementMapStatus): string {
  if (status === "warehouse_full") return "warehouse";
  return status;
}

function lineClass(status: AchievementMapStatus): string {
  if (status === "done") return "ach-map-line ach-map-line--done";
  if (status === "locked") return "ach-map-line ach-map-line--locked";
  if (status === "claimable" || status === "warehouse_full") {
    return "ach-map-line ach-map-line--ready";
  }
  return "ach-map-line";
}

function shorten(
  from: { x: number; y: number; r: number },
  to: { x: number; y: number; r: number },
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const gap = 8;
  return {
    x1: from.x + (dx / length) * (from.r + gap),
    y1: from.y + (dy / length) * (from.r + gap),
    x2: to.x - (dx / length) * (to.r + gap),
    y2: to.y - (dy / length) * (to.r + gap),
  };
}

function endpoint(id: string): { x: number; y: number; r: number } | null {
  if (id === "hub") {
    return {
      x: ACHIEVEMENT_MAP_CENTER,
      y: ACHIEVEMENT_MAP_CENTER,
      r: ACHIEVEMENT_HUB_SIZE / 2,
    };
  }
  const node = NODE_BY_ID.get(id);
  if (!node) return null;
  return { x: node.x, y: node.y, r: ACHIEVEMENT_NODE_SIZE / 2 };
}

function reveal(viewport: HTMLElement, target: HTMLElement) {
  const view = viewport.getBoundingClientRect();
  const box = target.getBoundingClientRect();
  const pad = 28;
  if (box.left < view.left + pad) {
    viewport.scrollLeft -= view.left + pad - box.left;
  }
  if (box.right > view.right - pad) {
    viewport.scrollLeft += box.right - (view.right - pad);
  }
  if (box.top < view.top + pad) {
    viewport.scrollTop -= view.top + pad - box.top;
  }
  if (box.bottom > view.bottom - pad) {
    viewport.scrollTop += box.bottom - (view.bottom - pad);
  }
}

function ProgressRing({
  ratio,
  ready,
  done = false,
}: {
  ratio: number;
  ready: boolean;
  done?: boolean;
}) {
  const shown = Math.max(0, Math.min(1, ratio));
  const tone = done ? " ach-map-ring--done" : ready ? " ach-map-ring--ready" : "";
  return (
    <svg
      className={`ach-map-ring${tone}`}
      viewBox="0 0 36 36"
      aria-hidden="true"
    >
      <circle className="ach-map-ring-track" cx="18" cy="18" r={RING_RADIUS} />
      {shown > 0 ? (
        <circle
          className="ach-map-ring-value"
          cx="18"
          cy="18"
          r={RING_RADIUS}
          strokeDasharray={`${shown * RING_LENGTH} ${RING_LENGTH}`}
          transform="rotate(-90 18 18)"
        />
      ) : null}
    </svg>
  );
}

export type AchievementsMapProps = {
  counts: Partial<AchievementCounts> | null;
  claimed: string[];
  warehouseFull: boolean;
  claiming: string | null;
  selectedId: string;
  onSelect: (id: string) => void;
  onClaim: (id: string) => void;
};

export function AchievementsMap({
  counts,
  claimed,
  warehouseFull,
  claiming,
  selectedId,
  onSelect,
  onClaim,
}: AchievementsMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const blockClick = useRef(false);
  const panFlag = useRef(false);
  const [panning, setPanning] = useState(false);
  const initialSelected = useRef(selectedId);
  const hubSelected = selectedId === "hub";
  const selected = hubSelected ? null : (findAchievement(selectedId) ?? ACHIEVEMENTS[0]);
  const completedCount = ACHIEVEMENTS.filter((item) => claimed.includes(item.id)).length;
  const achievementTotal = ACHIEVEMENTS.length;
  const hubRatio = achievementTotal === 0 ? 0 : completedCount / achievementTotal;
  const hubComplete = completedCount === achievementTotal && achievementTotal > 0;
  const selectedStatus = selected
    ? achievementMapStatus(selected, counts, claimed, warehouseFull)
    : hubComplete
      ? "done"
      : "progress";
  const progress = selected ? achievementProgressParts(selected, counts) : null;
  const predecessor = selected ? achievementPredecessorName(selected) : null;
  const barRatio = progress == null ? hubRatio : selectedStatus === "done" ? 1 : progress.ratio;
  const progressNow = progress == null
    ? completedCount
    : selectedStatus === "done"
      ? progress.threshold
      : Math.min(progress.value, progress.threshold);
  const progressValue = progress == null ? completedCount : progress.value;
  const progressMax = progress == null ? achievementTotal : progress.threshold;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollLeft = Math.max(0, (ACHIEVEMENT_MAP_VIEW_SIZE - viewport.clientWidth) / 2);
    viewport.scrollTop = Math.max(0, (ACHIEVEMENT_MAP_VIEW_SIZE - viewport.clientHeight) / 2);
    const openedId = initialSelected.current;
    const target = viewport.querySelector<HTMLElement>(
      openedId === "hub"
        ? "[data-achievement-hub='true']"
        : `[data-achievement-id="${openedId}"]`,
    );
    if (target) reveal(viewport, target);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
      viewport.scrollLeft += event.deltaX * unit;
      viewport.scrollTop += event.deltaY * unit;
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  function statusOf(id: string): AchievementMapStatus {
    const item = findAchievement(id);
    if (!item) return "progress";
    return achievementMapStatus(item, counts, claimed, warehouseFull);
  }

  return (
    <div className="ach-map-body">
      <div
        ref={viewportRef}
        className={`ach-map-view${panning ? " is-panning" : ""}`}
        role="region"
        aria-label="Карта достижений"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const viewport = viewportRef.current;
          if (!viewport) return;
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            left: viewport.scrollLeft,
            top: viewport.scrollTop,
            moved: false,
          };
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          const viewport = viewportRef.current;
          if (!current || !viewport || current.id !== event.pointerId) return;
          const dx = event.clientX - current.x;
          const dy = event.clientY - current.y;
          if (!current.moved && Math.hypot(dx, dy) <= 6) return;
          current.moved = true;
          if (!panFlag.current) {
            panFlag.current = true;
            setPanning(true);
          }
          viewport.scrollLeft = current.left - dx;
          viewport.scrollTop = current.top - dy;
        }}
        onPointerUp={(event) => {
          if (drag.current?.id === event.pointerId && drag.current.moved) {
            blockClick.current = true;
            requestAnimationFrame(() => {
              blockClick.current = false;
            });
          }
          drag.current = null;
          if (panFlag.current) {
            panFlag.current = false;
            setPanning(false);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          panFlag.current = false;
          setPanning(false);
        }}
        onClickCapture={(event) => {
          if (!blockClick.current) return;
          blockClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div
          className="ach-map-scale"
          style={{ width: ACHIEVEMENT_MAP_VIEW_SIZE, height: ACHIEVEMENT_MAP_VIEW_SIZE }}
        >
        <div
          className="ach-map-canvas"
          data-achievement-map="true"
          style={{
            width: ACHIEVEMENT_MAP_CANVAS,
            height: ACHIEVEMENT_MAP_CANVAS,
            transform: `scale(${ACHIEVEMENT_MAP_SCALE})`,
          }}
        >
          <svg className="ach-map-lines" viewBox={`0 0 ${ACHIEVEMENT_MAP_CANVAS} ${ACHIEVEMENT_MAP_CANVAS}`}>
            {MAP_EDGES.map((edge) => {
              const from = endpoint(edge.from);
              const to = endpoint(edge.to);
              if (!from || !to) return null;
              const segment = shorten(from, to);
              return (
                <line
                  key={`${edge.from}-${edge.to}`}
                  className={lineClass(statusOf(edge.to))}
                  data-achievement-edge={edge.to}
                  data-achievement-edge-kind={edge.kind}
                  x1={segment.x1}
                  y1={segment.y1}
                  x2={segment.x2}
                  y2={segment.y2}
                />
              );
            })}
          </svg>

          <button
            type="button"
            className={`ach-map-hub${hubComplete ? " ach-map-hub--done" : " ach-map-hub--progress"}${
              hubSelected ? " ach-map-node--selected" : ""
            }`}
            style={{
              left: ACHIEVEMENT_MAP_CENTER,
              top: ACHIEVEMENT_MAP_CENTER,
              width: ACHIEVEMENT_HUB_SIZE,
              height: ACHIEVEMENT_HUB_SIZE,
            }}
            data-achievement-hub="true"
            data-achievement-status={hubComplete ? "done" : "progress"}
            data-selected={hubSelected ? "true" : "false"}
            aria-pressed={hubSelected}
            aria-label="Сейф"
            title="Сейф"
            onClick={() => onSelect("hub")}
          >
            <ProgressRing ratio={hubRatio} ready={false} done={hubComplete} />
            <img src={vaultUrl} alt="" draggable={false} />
          </button>

          {MAP_NODES.map((node) => (
            <MapNode
              key={node.id}
              node={node}
              status={statusOf(node.id)}
              selected={selected != null && node.id === selected.id}
              onSelect={onSelect}
              counts={counts}
            />
          ))}
        </div>
        </div>
      </div>

      <aside
        className={`ach-map-detail ach-map-detail--${nodeStatusClass(selectedStatus)}`}
        data-achievement-detail={selected?.id ?? "hub"}
        data-achievement-status={selectedStatus}
      >
        <img
          className="ach-map-detail-art"
          src={selected ? NODE_ART[selected.family] : vaultUrl}
          alt=""
          draggable={false}
        />
        <div className="ach-map-detail-copy">
        <h4 className="ach-map-detail-name">
          <span>{selected ? achievementDisplayName(selected) : "Сейф"}</span>
          {selected && selectedStatus === "done" ? (
            <img className="ach-map-detail-check" src={checkUrl} alt="" draggable={false} />
          ) : null}
        </h4>
        <p className="ach-map-detail-condition">
          {selected ? achievementConditionText(selected) : "Выполненные достижения"}
        </p>
        <div className="ach-map-progress">
          <div
            className="ach-map-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progressMax}
            aria-valuenow={progressNow}
            aria-label="Прогресс"
          >
            <div
              className="ach-map-progress-fill"
              style={{ width: `${Math.round(barRatio * 100)}%` }}
            />
          </div>
          <p className="ach-map-progress-count">
            {progressValue.toLocaleString("ru-RU")} / {progressMax.toLocaleString("ru-RU")}
          </p>
        </div>
        </div>

        <div className="ach-map-detail-actions">
        {selectedStatus === "warehouse_full" ? (
          <p className="ach-map-blocked" title="Нет места на складе">Склад полон</p>
        ) : null}

        {selectedStatus === "locked" && predecessor ? (
          <p className="ach-map-note">Сначала получите «{predecessor}»</p>
        ) : null}
        </div>

        {selected && selectedStatus === "claimable" ? (
          <button
            type="button"
            className="ach-map-claim warehouse-window-activate warehouse-window-activate--ready"
            onClick={() => onClaim(selected.id)}
            disabled={claiming !== null}
          >
            {claiming === selected.id ? (
              "…"
            ) : (
              <>
                <img
                  className="streak-widget-btn-hand"
                  src={visitClaimHandUrl}
                  alt=""
                  draggable={false}
                />
                Получить
              </>
            )}
          </button>
        ) : null}
      </aside>
    </div>
  );
}

function MapNode({
  node,
  status,
  selected,
  counts,
  onSelect,
}: {
  node: AchievementMapNode;
  status: AchievementMapStatus;
  selected: boolean;
  counts: Partial<AchievementCounts> | null;
  onSelect: (id: string) => void;
}) {
  const item = findAchievement(node.id);
  if (!item) return null;
  const name = achievementDisplayName(item);
  const badge = achievementNodeBadge(item);
  const progress = achievementProgressParts(item, counts);
  const showRing = status === "progress" || status === "claimable" || status === "warehouse_full";
  const ringRatio = status === "progress" ? progress.ratio : 1;
  return (
    <button
      type="button"
      className={`ach-map-node ach-map-node--${nodeStatusClass(status)}${
        selected ? " ach-map-node--selected" : ""
      }`}
      style={{
        left: node.x,
        top: node.y,
        width: ACHIEVEMENT_NODE_SIZE,
        height: ACHIEVEMENT_NODE_SIZE,
      }}
      data-achievement-id={item.id}
      data-achievement-status={status}
      data-selected={selected ? "true" : "false"}
      aria-pressed={selected}
      aria-label={name}
      title={name}
      onClick={() => onSelect(item.id)}
    >
      {showRing ? (
        <ProgressRing ratio={ringRatio} ready={status !== "progress"} />
      ) : null}
      {status === "claimable" ? <span className="ach-map-ready-glow" /> : null}
      <span className="ach-map-node-icon">
        <img src={NODE_ART[item.family]} alt="" draggable={false} />
      </span>
      {badge ? <span className="ach-map-badge">{badge}</span> : null}
      {status === "done" ? (
        <img className="ach-map-mark" src={checkUrl} alt="" draggable={false} />
      ) : null}
      {status === "locked" ? (
        <img className="ach-map-mark" src={lockUrl} alt="" draggable={false} />
      ) : null}
    </button>
  );
}

export function AchievementsPanel({
  warehouseUsed = 0,
  warehouseCapacity = 10,
  onClaimed,
}: PanelProps) {
  const [counts, setCounts] = useState<Partial<AchievementCounts> | null>(null);
  const [claimed, setClaimed] = useState<string[]>([]);
  const [space, setSpace] = useState({
    used: warehouseUsed,
    capacity: warehouseCapacity,
  });
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState("hub");

  useEffect(() => {
    api.getAchievements()
      .then((data) => {
        setCounts(data.counts);
        setClaimed(data.claimed);
        if (data.warehouse) {
          setSpace({
            used: data.warehouse.used,
            capacity: data.warehouse.capacity,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleClaim(id: string) {
    if (claiming) return;
    setClaiming(id);
    try {
      const res = await api.claimAchievement(id);
      setClaimed((prev) => [...prev, id]);
      if (res.warehouse) {
        setSpace({
          used: res.warehouse.used,
          capacity: res.warehouse.capacity,
        });
      }
      onClaimed(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "Warehouse full") {
        setSpace((prev) => ({ ...prev, used: Math.max(prev.used, prev.capacity) }));
      }
      if (message === "Already claimed") {
        setClaimed((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
    }
    setClaiming(null);
  }

  const warehouseFull = space.used >= space.capacity;

  return (
    <div className="ach-map-panel" data-achievements-panel="true">
      {loading ? (
        <p className="ach-map-loading">Загрузка…</p>
      ) : (
        <AchievementsMap
          counts={counts}
          claimed={claimed}
          warehouseFull={warehouseFull}
          claiming={claiming}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onClaim={handleClaim}
        />
      )}
    </div>
  );
}

type ModalProps = {
  onClose: () => void;
  onClaimed: (result: AchievementClaimResult) => void;
  warehouseUsed?: number;
  warehouseCapacity?: number;
};

/** Standalone achievements modal from the field achievements button. */
export default function AchievementsModal({
  onClose,
  onClaimed,
  warehouseUsed,
  warehouseCapacity,
}: ModalProps) {
  return (
    <motion.div
      className="help-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
    >
      <motion.div
        className="game-info-card ach-map-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ach-map-title"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="inc-modal-hero">
          <img className="inc-modal-art" src={medalUrl} alt="" draggable={false} />
          <div className="inc-modal-brand">
            <h3 className="inc-modal-brand-name" id="ach-map-title">Достижения</h3>
          </div>
          <button
            type="button"
            className="inc-modal-close-btn"
            aria-label="Закрыть"
            onClick={onClose}
          />
        </div>
        <div className="inc-modal-sheet">
          <AchievementsPanel
            warehouseUsed={warehouseUsed}
            warehouseCapacity={warehouseCapacity}
            onClaimed={onClaimed}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
