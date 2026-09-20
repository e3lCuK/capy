/**
 * Help modal: red / gold / grey flask tabs.
 * Opening the live flask lands on the matching tab.
 */

import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import FlaskHelpMiniArt from "@/components/v2/FlaskHelpMiniArt";
import {
  FLASK_INCOME_HELP_TABS,
  goldFlaskIntervalRows,
  greyFlaskIntervalRows,
  type FlaskIncomeHelpTone,
} from "@/lib/flaskIncomeHelp";
import { formatEnergyWaitMinutes } from "@/lib/vaultCapitalCurve";

type Props = {
  onClose: () => void;
  initialTab?: FlaskIncomeHelpTone;
};

function intervalRowsFor(tone: FlaskIncomeHelpTone) {
  if (tone === "red") {
    return [{ label: "1 игровая секунда", wait: formatEnergyWaitMinutes(0) }];
  }
  if (tone === "gold") return goldFlaskIntervalRows();
  return greyFlaskIntervalRows();
}

export default function FlaskIncomeHelpModal({
  onClose,
  initialTab = "gold",
}: Props) {
  const [tab, setTab] = useState<FlaskIncomeHelpTone>(initialTab);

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

        <div
          className="flask-help-tabs"
          role="tablist"
          aria-label="Цвет колбы"
        >
          {FLASK_INCOME_HELP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`flask-help-tab-${t.id}`}
              aria-controls={`flask-help-panel-${t.id}`}
              aria-selected={tab === t.id}
              className={`flask-help-tab flask-help-tab--${t.id}${
                tab === t.id ? " flask-help-tab--active" : ""
              }`}
              onClick={() => setTab(t.id)}
            >
              {t.tabLabel}
            </button>
          ))}
        </div>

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
                    className={`tree-stage-row flask-help-row flask-help-row--${t.id}`}
                  >
                    <FlaskHelpMiniArt
                      tone={t.id}
                      fill={t.fill}
                      label={t.artLabel}
                    />
                    <div className="tree-stage-info flask-help-copy">
                      <div className="flask-help-head">
                        <p className="tree-stage-name">{t.title}</p>
                        <span
                          className={`tree-stage-badge flask-help-badge--${t.id}`}
                        >
                          {t.badge}
                        </span>
                      </div>
                      <p className="tree-stage-range flask-help-body">
                        {t.body}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="flask-help-intervals-title">
                  Время на 1 игровую секунду
                </p>
                <div className="tree-stages-list flask-help-intervals">
                  {intervals.map((row) => (
                    <div key={row.label} className="tree-stage-row">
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
        </div>
      </motion.div>
    </motion.div>
  );
}
