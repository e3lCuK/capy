/**
 * One field handbook: flask colors, vault capital, and growth stages.
 */

import { useState } from "react";
import { motion } from "framer-motion";
import bookUrl from "@/assets/field-guide-book.webp";
import FarmStagesHelpModal, {
  type FarmStagesHelpTab,
} from "@/components/v2/FarmStagesHelpModal";
import FlaskIncomeHelpModal from "@/components/v2/FlaskIncomeHelpModal";
import type { FlaskIncomeHelpTone } from "@/lib/flaskIncomeHelp";

export type FieldGuideSection = "flasks" | "growth";

type Props = {
  onClose: () => void;
  initialSection?: FieldGuideSection;
  flaskTab?: FlaskIncomeHelpTone;
  growthTab?: FarmStagesHelpTab;
  treeGrowthMm: number;
  warehouseCapacity: number;
  factoryLifetimeJuice: number;
};

const SECTIONS: Array<{ id: FieldGuideSection; label: string }> = [
  { id: "flasks", label: "Экономика" },
  { id: "growth", label: "Строительство" },
];

export default function FieldGuideModal({
  onClose,
  initialSection = "flasks",
  flaskTab = "gold",
  growthTab = "tree",
  treeGrowthMm,
  warehouseCapacity,
  factoryLifetimeJuice,
}: Props) {
  const [section, setSection] = useState<FieldGuideSection>(initialSection);

  return (
    <motion.div
      className="help-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      data-field-guide="true"
      data-field-guide-section={section}
    >
      <motion.div
        className="game-info-card field-guide-modal"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        lang="ru"
        aria-modal="true"
        aria-labelledby="field-guide-title"
      >
        <div className="field-guide-hero">
          <img
            className="field-guide-book"
            src={bookUrl}
            alt=""
            draggable={false}
          />
          <h3 className="field-guide-title" id="field-guide-title">
            Справочник
          </h3>
          <button
            type="button"
            className="inc-modal-close-btn"
            onClick={onClose}
            aria-label="Закрыть"
          />
        </div>

        <div className="field-guide-sheet">
        <div className="field-guide-tabs" role="tablist" aria-label="Разделы справочника">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`field-guide-tab-${item.id}`}
              aria-controls={`field-guide-panel-${item.id}`}
              aria-selected={section === item.id}
              className={`field-guide-tab${
                section === item.id ? " field-guide-tab--active" : ""
              }`}
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="field-guide-panels">
          <div
            role="tabpanel"
            id="field-guide-panel-flasks"
            aria-labelledby="field-guide-tab-flasks"
            aria-hidden={section !== "flasks"}
            className={`field-guide-panel${
              section !== "flasks" ? " field-guide-panel--inactive" : ""
            }`}
          >
            <FlaskIncomeHelpModal embedded initialTab={flaskTab} onClose={onClose} />
          </div>
          <div
            role="tabpanel"
            id="field-guide-panel-growth"
            aria-labelledby="field-guide-tab-growth"
            aria-hidden={section !== "growth"}
            className={`field-guide-panel${
              section !== "growth" ? " field-guide-panel--inactive" : ""
            }`}
          >
            <FarmStagesHelpModal
              embedded
              treeGrowthMm={treeGrowthMm}
              warehouseCapacity={warehouseCapacity}
              factoryLifetimeJuice={factoryLifetimeJuice}
              initialTab={growthTab}
              onClose={onClose}
            />
          </div>
        </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
