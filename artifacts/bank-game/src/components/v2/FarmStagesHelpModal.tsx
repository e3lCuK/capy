/**
 * Help modal: tree, warehouse, and factory stage ladders.
 * Same shell / row style as the old «Стадии роста дерева» list.
 */

import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import treeArtUrl from "@/assets/apple-tree-stage1-bare.webp";
import warehouseArtUrl from "@/assets/warehouse-field.webp";
import factoryArtUrl from "@/assets/factory-field.webp";
import { V3_APPLE_STAGE_MULTIPLIER } from "@/lib/appleProduction";
import { TREE_STAGE_NAMES } from "@/lib/engine";
import {
  describeCurrentTreeGrowth,
  treeStageRangeLabel,
} from "@/lib/treeStageHelp";
import {
  V3_FACTORY_STAGE_TABLE,
  describeCurrentFactoryStage,
  factoryStageRangeLabel,
} from "@/lib/juiceProduction";
import {
  V3_WAREHOUSE_STAGE_TABLE,
  describeCurrentWarehouseStage,
  warehouseStageRangeLabel,
} from "@/lib/warehouse";

export type FarmStagesHelpTab = "tree" | "warehouse" | "factory";

type Props = {
  onClose: () => void;
  treeGrowthMm: number;
  warehouseCapacity: number;
  factoryLifetimeJuice: number;
  initialTab?: FarmStagesHelpTab;
  /** Chapter inside the field guide, without its own overlay. */
  embedded?: boolean;
};

const TABS: Array<{ id: FarmStagesHelpTab; label: string }> = [
  { id: "tree", label: "Яблоня" },
  { id: "warehouse", label: "Склад" },
  { id: "factory", label: "Завод" },
];

const TREE_STAGE_HELP_ROWS = [0, 1, 2, 3, 4] as const;

/** Five stages, a small step so a later row is only a little larger. */
const STAGE_ICON_PX = [28, 31, 34, 37, 40] as const;

function formatStageFactor(value: number): string {
  if (Number.isInteger(value)) return `×${value}`;
  const text = value.toFixed(2).replace(/0+$/, "").replace(".", ",");
  return `×${text}`;
}

function appleLoadLabel(count: number): string {
  const n = Math.abs(count) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return `${count} яблок`;
  if (last > 1 && last < 5) return `${count} яблока`;
  if (last === 1) return `${count} яблоко`;
  return `${count} яблок`;
}

function stageIconPx(index: number): number {
  const i = Math.max(0, Math.min(STAGE_ICON_PX.length - 1, index));
  return STAGE_ICON_PX[i] ?? STAGE_ICON_PX[0];
}

function StageObjectIcon({ src, index }: { src: string; index: number }) {
  const size = stageIconPx(index);
  return (
    <img
      className="field-guide-stage-icon"
      src={src}
      alt=""
      draggable={false}
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}

function TreeStagesHelpBody({ mm }: { mm: number }) {
  const growthNow = describeCurrentTreeGrowth(mm);
  const nowVisual = growthNow.stage - 1;
  return (
    <>
      <div className="field-guide-card">
        <p className="tree-stage-now" data-tree-stage-now="true">
          {growthNow.headline}
        </p>
        <p className="tree-stage-range flask-help-body">
          Уход за яблоней приносит яблоки. Стадия увеличивает урожай.
        </p>
      </div>
      <div className="tree-stages-list">
        {TREE_STAGE_HELP_ROWS.map((i) => {
          const isCurrent = nowVisual === i;
          const isDone = nowVisual > i;
          return (
            <div
              key={i}
              className={`tree-stage-row field-guide-card${isCurrent ? " tree-stage-row-current" : ""}${!isCurrent && isDone ? " tree-stage-row-done" : ""}`}
            >
              <span className="tree-stage-art" aria-hidden="true" data-tree-stage={i}>
                <StageObjectIcon src={treeArtUrl} index={i} />
              </span>
              <div className="tree-stage-info">
                <p className="tree-stage-name">Стадия {TREE_STAGE_NAMES[i]}</p>
                <p className="tree-stage-range">{treeStageRangeLabel(i)}</p>
                <p className="tree-stage-range">
                  урожай {formatStageFactor(V3_APPLE_STAGE_MULTIPLIER[i])}
                </p>
                {isCurrent ? (
                  <div className="tree-stage-progress-wrap">
                    <div
                      className="tree-stage-progress-bar"
                      style={{ width: `${growthNow.progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>
              {isCurrent && <span className="tree-stage-badge">Сейчас</span>}
              {!isCurrent && isDone && (
                <span className="tree-stage-badge tree-stage-badge-done">✓</span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function WarehouseStagesHelpBody({ capacity }: { capacity: number }) {
  const now = describeCurrentWarehouseStage(capacity);
  return (
    <>
      <div className="field-guide-card">
        <p className="tree-stage-now" data-warehouse-stage-now="true">
          {now.headline}
        </p>
        <p className="tree-stage-range flask-help-body">
          Уход за складом приносит шестерёнки. Одна шестерёнка добавляет одно
          место. Яблоки, сок и шестерёнки делят эту ёмкость. Стадия ускоряет
          получение шестерёнок.
        </p>
      </div>
      <div className="tree-stages-list">
        {V3_WAREHOUSE_STAGE_TABLE.map((row) => {
          const isCurrent = now.stage === row.stage;
          const isDone = now.stage > row.stage;
          return (
            <div
              key={row.stage}
              className={`tree-stage-row field-guide-card${isCurrent ? " tree-stage-row-current" : ""}${!isCurrent && isDone ? " tree-stage-row-done" : ""}`}
            >
              <span
                className="tree-stage-art"
                aria-hidden="true"
                data-warehouse-stage={row.stage}
              >
                <StageObjectIcon src={warehouseArtUrl} index={row.stage - 1} />
              </span>
              <div className="tree-stage-info">
                <p className="tree-stage-name">Стадия {row.name}</p>
                <p className="tree-stage-range">
                  места: {warehouseStageRangeLabel(row.stage)}
                </p>
                <p className="tree-stage-range">
                  шестерёнки {formatStageFactor(row.multiplier)}
                </p>
                {isCurrent ? (
                  <div className="tree-stage-progress-wrap">
                    <div
                      className="tree-stage-progress-bar"
                      style={{ width: `${now.progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>
              {isCurrent && <span className="tree-stage-badge">Сейчас</span>}
              {!isCurrent && isDone && (
                <span className="tree-stage-badge tree-stage-badge-done">✓</span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function FactoryStagesHelpBody({ lifetimeJuice }: { lifetimeJuice: number }) {
  const now = describeCurrentFactoryStage(lifetimeJuice);
  return (
    <>
      <div className="field-guide-card">
        <p className="tree-stage-now" data-factory-stage-now="true">
          {now.headline}
        </p>
        <p className="tree-stage-range flask-help-body">
          Завод перерабатывает яблоки в сок. Сок хранится на складе. Стадия
          задаёт загрузку и ускоряет варку.
        </p>
      </div>
      <div className="tree-stages-list">
        {V3_FACTORY_STAGE_TABLE.map((row) => {
          const isCurrent = now.stage === row.stage;
          const isDone = now.stage > row.stage;
          return (
            <div
              key={row.stage}
              className={`tree-stage-row field-guide-card${isCurrent ? " tree-stage-row-current" : ""}${!isCurrent && isDone ? " tree-stage-row-done" : ""}`}
            >
              <span
                className="tree-stage-art"
                aria-hidden="true"
                data-factory-stage={row.stage}
              >
                <StageObjectIcon src={factoryArtUrl} index={row.stage - 1} />
              </span>
              <div className="tree-stage-info">
                <p className="tree-stage-name">Стадия {row.name}</p>
                <p className="tree-stage-range">
                  сок: {factoryStageRangeLabel(row.stage)}
                </p>
                <p className="tree-stage-range">
                  загрузка {appleLoadLabel(row.maxLoad)}
                </p>
                {isCurrent ? (
                  <div className="tree-stage-progress-wrap">
                    <div
                      className="tree-stage-progress-bar"
                      style={{ width: `${now.progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>
              {isCurrent && <span className="tree-stage-badge">Сейчас</span>}
              {!isCurrent && isDone && (
                <span className="tree-stage-badge tree-stage-badge-done">✓</span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function FarmStagesHelpModal({
  onClose,
  treeGrowthMm,
  warehouseCapacity,
  factoryLifetimeJuice,
  initialTab = "tree",
  embedded = false,
}: Props) {
  const [tab, setTab] = useState<FarmStagesHelpTab>(initialTab);

  const chapter = (
    <>
        <div
          className="farm-stages-help-tabs"
          role="tablist"
          aria-label="Стадии яблони, склада и завода"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`farm-stages-help-tab-${t.id}`}
              aria-controls={`farm-stages-help-panel-${t.id}`}
              aria-selected={tab === t.id}
              className={`farm-stages-help-tab${
                tab === t.id ? " farm-stages-help-tab--active" : ""
              }`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="farm-stages-help-panels">
          <div
            role="tabpanel"
            id="farm-stages-help-panel-tree"
            aria-labelledby="farm-stages-help-tab-tree"
            aria-hidden={tab !== "tree"}
            className={`farm-stages-help-panel${
              tab !== "tree" ? " farm-stages-help-panel--inactive" : ""
            }`}
          >
            <TreeStagesHelpBody mm={treeGrowthMm} />
          </div>
          <div
            role="tabpanel"
            id="farm-stages-help-panel-warehouse"
            aria-labelledby="farm-stages-help-tab-warehouse"
            aria-hidden={tab !== "warehouse"}
            className={`farm-stages-help-panel${
              tab !== "warehouse" ? " farm-stages-help-panel--inactive" : ""
            }`}
          >
            <WarehouseStagesHelpBody capacity={warehouseCapacity} />
          </div>
          <div
            role="tabpanel"
            id="farm-stages-help-panel-factory"
            aria-labelledby="farm-stages-help-tab-factory"
            aria-hidden={tab !== "factory"}
            className={`farm-stages-help-panel${
              tab !== "factory" ? " farm-stages-help-panel--inactive" : ""
            }`}
          >
            <FactoryStagesHelpBody lifetimeJuice={factoryLifetimeJuice} />
          </div>
        </div>
    </>
  );

  if (embedded) {
    return (
      <div
        className="field-guide-chapter"
        data-farm-stages-help="true"
        data-farm-stages-tab={tab}
      >
        {chapter}
      </div>
    );
  }

  return (
    <motion.div
      className="help-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      data-farm-stages-help="true"
      data-farm-stages-tab={tab}
    >
      <motion.div
        className="help-modal farm-stages-help-modal"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="farm-stages-help-title"
      >
        <div className="help-modal-header">
          <h3 className="help-modal-title" id="farm-stages-help-title">
            Стадии развития
          </h3>
          <button
            type="button"
            className="help-modal-close"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>
        {chapter}
      </motion.div>
    </motion.div>
  );
}
