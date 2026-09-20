/**
 * Help modal: tree, warehouse, and factory stage ladders.
 * Same shell / row style as the old «Стадии роста дерева» list.
 */

import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { WarehouseStageArt } from "@/components/AppleBasket";
import { FactoryStageArt } from "@/components/Factory";
import TreeSVG from "@/components/TreeSVG";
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
};

const TABS: Array<{ id: FarmStagesHelpTab; label: string }> = [
  { id: "tree", label: "Дерево" },
  { id: "warehouse", label: "Склад" },
  { id: "factory", label: "Завод" },
];

const TREE_STAGE_HELP_ROWS = [0, 1, 2, 3, 4] as const;

function TreeStagesHelpBody({ mm }: { mm: number }) {
  const growthNow = describeCurrentTreeGrowth(mm);
  const nowVisual = growthNow.stage - 1;
  return (
    <>
      <p className="tree-stage-now" data-tree-stage-now="true">
        {growthNow.headline}
      </p>
      <div className="tree-stages-list">
        {TREE_STAGE_HELP_ROWS.map((i) => {
          const isCurrent = nowVisual === i;
          const isDone = nowVisual > i;
          return (
            <div
              key={i}
              className={`tree-stage-row${isCurrent ? " tree-stage-row-current" : ""}${!isCurrent && isDone ? " tree-stage-row-done" : ""}`}
            >
              <span className="tree-stage-art" aria-hidden="true">
                <TreeSVG stage={i} size={40} />
              </span>
              <div className="tree-stage-info">
                <p className="tree-stage-name">Стадия {TREE_STAGE_NAMES[i]}</p>
                <p className="tree-stage-range">{treeStageRangeLabel(i)}</p>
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
      <p className="tree-stage-now" data-warehouse-stage-now="true">
        {now.headline}
      </p>
      <div className="tree-stages-list">
        {V3_WAREHOUSE_STAGE_TABLE.map((row) => {
          const isCurrent = now.stage === row.stage;
          const isDone = now.stage > row.stage;
          return (
            <div
              key={row.stage}
              className={`tree-stage-row${isCurrent ? " tree-stage-row-current" : ""}${!isCurrent && isDone ? " tree-stage-row-done" : ""}`}
            >
              <span className="tree-stage-art" aria-hidden="true">
                <WarehouseStageArt stage={row.stage} />
              </span>
              <div className="tree-stage-info">
                <p className="tree-stage-name">Стадия {row.name}</p>
                <p className="tree-stage-range">
                  {warehouseStageRangeLabel(row.stage)}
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
      <p className="tree-stage-now" data-factory-stage-now="true">
        {now.headline}
      </p>
      <div className="tree-stages-list">
        {V3_FACTORY_STAGE_TABLE.map((row) => {
          const isCurrent = now.stage === row.stage;
          const isDone = now.stage > row.stage;
          return (
            <div
              key={row.stage}
              className={`tree-stage-row${isCurrent ? " tree-stage-row-current" : ""}${!isCurrent && isDone ? " tree-stage-row-done" : ""}`}
            >
              <span className="tree-stage-art" aria-hidden="true">
                <FactoryStageArt stage={row.stage} />
              </span>
              <div className="tree-stage-info">
                <p className="tree-stage-name">Стадия {row.name}</p>
                <p className="tree-stage-range">
                  {factoryStageRangeLabel(row.stage)}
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
}: Props) {
  const [tab, setTab] = useState<FarmStagesHelpTab>(initialTab);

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

        <div
          className="farm-stages-help-tabs"
          role="tablist"
          aria-label="Стадии дерева, склада и завода"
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
      </motion.div>
    </motion.div>
  );
}
