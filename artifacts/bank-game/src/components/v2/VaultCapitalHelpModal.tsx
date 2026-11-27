/**
 * Help modal: capital → energy wait table + where capital sits.
 * Same shell / row style as «Стадии роста дерева».
 */

import { motion } from "framer-motion";
import { X } from "lucide-react";
import {
  formatEnergyWaitMinutes,
  VAULT_CAPITAL_CURVE_MARKS,
} from "@/lib/vaultCapitalCurve";

type Props = {
  onClose: () => void;
  /** Capital still in the vault (safe). Kept for the field-guide caller. */
  vaultBalance?: number;
  /** Capital already on the tree chest. Kept for the field-guide caller. */
  treeCapital?: number;
  /** Chapter inside the field guide, without its own overlay. */
  embedded?: boolean;
};

export default function VaultCapitalHelpModal({
  onClose,
  embedded = false,
}: Props) {
  const chapter = (
    <>
        <p className="flask-help-intervals-title vault-capital-help-speed">
          Скорость производства
        </p>
        <div className="vault-capital-help-panels">
          <div className="tree-stages-list">
            {VAULT_CAPITAL_CURVE_MARKS.map((m) => (
              <div key={m.capital} className="tree-stage-row">
                <div className="tree-stage-info">
                  <p className="tree-stage-name">{m.label}</p>
                  <p className="tree-stage-range">{"Капитал в\u00A0объекте"}</p>
                </div>
                <span className="tree-stage-badge">
                  {formatEnergyWaitMinutes(m.capital)}
                </span>
              </div>
            ))}
          </div>
        </div>
    </>
  );

  if (embedded) {
    return (
      <div className="field-guide-chapter" data-vault-capital-help="true">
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
      data-vault-capital-help="true"
    >
      <motion.div
        className="help-modal vault-capital-help-modal"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vault-capital-help-title"
      >
        <div className="help-modal-header">
          <h3 className="help-modal-title" id="vault-capital-help-title">
            Сейф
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
