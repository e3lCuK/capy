import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { getLevelProgress } from "@/lib/levels";

interface Props {
  totalXP: number;
  level: number;
  /** Triggers pulse; +XP label lives in field-level-xp-popup (cream pill). */
  xpGain?: number | null;
  onClick?: () => void;
}

function formatXp(n: number): string {
  return n.toLocaleString("ru-RU");
}

export default function LevelWidget({
  totalXP,
  level,
  xpGain,
  onClick,
}: Props) {
  const [showGain, setShowGain] = useState(false);
  const prog = getLevelProgress(totalXP);
  const pct = prog.isMax
    ? 100
    : prog.xpNeeded
      ? Math.min(100, Math.max(0, (prog.xpInLevel / prog.xpNeeded) * 100))
      : 100;
  const xpLabel = prog.isMax
    ? `${formatXp(prog.xpInLevel)} · MAX`
    : `${formatXp(prog.xpInLevel)} / ${formatXp(prog.xpNeeded ?? 0)}`;

  useEffect(() => {
    if (xpGain != null && xpGain > 0) {
      setShowGain(true);
      const t = setTimeout(() => setShowGain(false), 550);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [xpGain]);

  return (
    <div
      className="lvl-badge-wrap"
      data-level-widget="true"
      aria-label={`Уровень ${level}, опыт ${xpLabel}`}
      onClick={onClick}
    >
      <motion.div
        className="lvl-badge"
        animate={showGain ? { scale: [1, 1.06, 1] } : { scale: 1 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      >
        <span className="lvl-badge-num" data-level-number="true">
          {level}
        </span>
        <div className="lvl-xp-track" data-level-xp-bar="true">
          <motion.div
            className="lvl-xp-fill"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: "spring", stiffness: 60, damping: 18 }}
          />
          <span className="lvl-xp-label" data-level-xp-label="true">
            {xpLabel}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
