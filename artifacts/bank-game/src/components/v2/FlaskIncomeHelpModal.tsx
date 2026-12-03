/**
 * Help modal: red / gold / grey flask tabs.
 * Opening the live flask lands on the matching tab.
 */

import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import lightningGrayUrl from "@/assets/energy-lightning-gray.webp";
import lightningRedUrl from "@/assets/energy-lightning-red.webp";
import lightningGoldUrl from "@/assets/warehouse-lightning.webp";
import {
  FLASK_HELP_NOTES,
  FLASK_INCOME_HELP_TABS,
  goldFlaskIntervalRows,
  greyFlaskIntervalRows,
  type FlaskIncomeHelpTone,
} from "@/lib/flaskIncomeHelp";
import { formatEnergyWaitMinutes } from "@/lib/vaultCapitalCurve";

type Props = {
  onClose: () => void;
  initialTab?: FlaskIncomeHelpTone;
  /** Chapter inside the field guide, without its own overlay. */
  embedded?: boolean;
};

const CELL_LIGHTNING: Record<FlaskIncomeHelpTone, string> = {
  gold: lightningGoldUrl,
  red: lightningRedUrl,
  grey: lightningGrayUrl,
};

function intervalRowsFor(tone: FlaskIncomeHelpTone) {
  if (tone === "red") {
    return [{ label: "1 игровая секунда", wait: formatEnergyWaitMinutes(0) }];
  }
  if (tone === "gold") return goldFlaskIntervalRows();
  return greyFlaskIntervalRows();
}

function helpTab(id: FlaskIncomeHelpTone) {
  const found = FLASK_INCOME_HELP_TABS.find((item) => item.id === id);
  if (!found) throw new Error(`missing flask help tab ${id}`);
  return found;
}

export default function FlaskIncomeHelpModal({
  onClose,
  initialTab = "gold",
  embedded = false,
}: Props) {
  const [tab, setTab] = useState<FlaskIncomeHelpTone>(initialTab);
  const [productionTone, setProductionTone] = useState<"red" | "gold">(
    initialTab === "red" ? "red" : "gold",
  );
  const showProduction = () => setTab(productionTone);
  const showExcess = () => setTab("grey");
  const showKind = (tone: "red" | "gold") => {
    setProductionTone(tone);
    setTab(tone);
  };

  const chapter = (
    <>
        <div
          className="flask-help-tabs"
          role="tablist"
          aria-label="Вид дохода"
        >
          <button
            type="button"
            role="tab"
            id="flask-help-tab-production"
            aria-controls={`flask-help-panel-${productionTone}`}
            aria-selected={tab !== "grey"}
            className={`flask-help-tab${
              tab !== "grey" ? " flask-help-tab--active" : ""
            }`}
            onClick={showProduction}
          >
            Производство
          </button>
          <button
            type="button"
            role="tab"
            id="flask-help-tab-grey"
            aria-controls="flask-help-panel-grey"
            aria-selected={tab === "grey"}
            className={`flask-help-tab flask-help-tab--grey${
              tab === "grey" ? " flask-help-tab--active" : ""
            }`}
            onClick={showExcess}
          >
            {helpTab("grey").tabLabel}
          </button>
        </div>
        {tab !== "grey" ? (
          <div
            className="flask-help-tabs flask-help-tabs--kind"
            role="tablist"
            aria-label="Тип производства"
          >
            {(["gold", "red"] as const).map((tone) => (
              <button
                key={tone}
                type="button"
                role="tab"
                id={`flask-help-tab-${tone}`}
                aria-controls={`flask-help-panel-${tone}`}
                aria-selected={tab === tone}
                className={`flask-help-tab flask-help-tab--${tone}${
                  tab === tone ? " flask-help-tab--active" : ""
                }`}
                onClick={() => showKind(tone)}
              >
                {helpTab(tone).tabLabel}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flask-help-panels">
          {FLASK_INCOME_HELP_TABS.map((t) => {
            const intervals = intervalRowsFor(t.id);
            return (
              <div
                key={t.id}
                role="tabpanel"
                id={`flask-help-panel-${t.id}`}
                aria-labelledby={`flask-help-tab-${t.id}`}
                aria-hidden={tab !== t.id}
                data-flask-help-panel={t.id}
                className={`flask-help-panel${
                  tab !== t.id ? " flask-help-panel--inactive" : ""
                }`}
              >
                <div className="tree-stages-list flask-help-list">
                  <div
                    className={`tree-stage-row field-guide-card flask-help-row flask-help-row--${t.id}`}
                  >
                    <span
                      className={`flask-help-cell flask-help-cell--${t.id}`}
                      data-flask-help-cell={t.id}
                      aria-hidden="true"
                    >
                      <span className="flask-help-cell-well">
                        <span
                          className="flask-help-cell-fill"
                          style={{ height: `${Math.round(t.fill * 100)}%` }}
                        />
                      </span>
                      <img
                        className="flask-help-cell-icon"
                        src={CELL_LIGHTNING[t.id]}
                        alt=""
                        draggable={false}
                      />
                    </span>
                    <div className="tree-stage-info flask-help-copy">
                      <div className="flask-help-head">
                        <p className="tree-stage-name">{t.title}</p>
                        <span
                          className={`tree-stage-badge flask-help-badge--${t.id}`}
                        >
                          {t.badge}
                        </span>
                      </div>
                      {t.body.split("\n\n").map((paragraph) => (
                        <p
                          key={paragraph}
                          className="tree-stage-range flask-help-body"
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>

                <p className="flask-help-intervals-title">
                  Время на 1 игровую секунду
                </p>
                <div className="tree-stages-list flask-help-intervals">
                  {intervals.map((row) => (
                    <div key={row.label} className="tree-stage-row field-guide-card">
                      <div className="tree-stage-info">
                        <p className="tree-stage-name">{row.label}</p>
                      </div>
                      <span className="tree-stage-badge">{row.wait}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="flask-help-notes">
            {FLASK_HELP_NOTES.map((note) => (
              <div key={note.title} className="field-guide-card">
                <p className="flask-help-intervals-title">{note.title}</p>
                <p className="tree-stage-range flask-help-body">{note.body}</p>
              </div>
            ))}
          </div>
        </div>
    </>
  );

  if (embedded) {
    return (
      <div
        className="field-guide-chapter"
        data-flask-income-help="true"
        data-flask-help-tab={tab}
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
      data-flask-income-help="true"
      data-flask-help-tab={tab}
    >
      <motion.div
        className="help-modal flask-help-modal"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="flask-income-help-title"
      >
        <div className="help-modal-header">
          <h3 className="help-modal-title" id="flask-income-help-title">
            Колба дохода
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
