import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { api, type AchievementClaimResult } from "@/lib/api";
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_TIER_LABELS,
  achievementNeedsWarehouseSlot,
  achievementRewardLabel,
  type AchievementCountKey,
  type AchievementCounts,
  type AchievementDef,
} from "@/lib/achievements";

export { ACHIEVEMENTS } from "@/lib/achievements";

type PanelProps = {
  warehouseUsed?: number;
  warehouseCapacity?: number;
  onClaimed: (result: AchievementClaimResult) => void;
};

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
    } catch {}
    setClaiming(null);
  }

  function getProgress(a: AchievementDef): { pct: number; frozen: boolean; done: boolean } {
    const isClaimed = claimed.includes(a.id);
    if (isClaimed) return { pct: 100, frozen: false, done: true };

    const prevClaimed = a.prevId === null || claimed.includes(a.prevId);
    if (!prevClaimed) return { pct: 0, frozen: true, done: false };

    const val = counts ? Number(counts[a.countKey as AchievementCountKey]) || 0 : 0;
    const pct = Math.min(100, Math.round((val / a.threshold) * 100));
    return { pct, frozen: false, done: false };
  }

  const warehouseFull = space.used >= space.capacity;
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];

  if (loading) {
    return <p className="xp-history-empty">Загрузка…</p>;
  }

  return (
    <div className="ach-tiers" data-achievements-panel="true">
      {tiers.map((tier) => (
        <div key={tier} className="ach-tier-group">
          <div className="ach-tier-header">
            <span className="ach-tier-label">{ACHIEVEMENT_TIER_LABELS[tier]}</span>
            <span className="ach-tier-reward">
              {achievementRewardLabel(tier === 1 ? "apple" : tier === 2 ? "gear" : "juice")}
            </span>
          </div>
          <div className="ach-list">
            {ACHIEVEMENTS.filter((a) => a.tier === tier).map((a) => {
              const { pct, frozen, done } = getProgress(a);
              const val = counts ? Number(counts[a.countKey]) || 0 : 0;
              const needsSlot = achievementNeedsWarehouseSlot(a.rewardKind);
              const noSpace = needsSlot && warehouseFull;
              const canClaim = !done && !frozen && pct >= 100 && !noSpace;
              return (
                <div key={a.id} className={`ach-item${done ? " ach-item-done" : frozen ? " ach-item-frozen" : ""}`}>
                  <div className="ach-item-top">
                    <span className="ach-item-icon">{a.icon}</span>
                    <span className="ach-item-label">{a.label}</span>
                    {done ? (
                      <span className="ach-item-check">✓</span>
                    ) : canClaim ? (
                      <button
                        className="ach-claim-btn"
                        onClick={() => handleClaim(a.id)}
                        disabled={claiming === a.id}
                      >
                        {claiming === a.id ? "…" : achievementRewardLabel(a.rewardKind)}
                      </button>
                    ) : noSpace && !frozen && pct >= 100 ? (
                      <span className="ach-item-lock" title="Нет места на складе">Склад полон</span>
                    ) : frozen ? (
                      <span className="ach-item-lock">🔒</span>
                    ) : null}
                  </div>
                  <div className="ach-bar-track">
                    {frozen ? (
                      <div className="ach-bar-frozen" />
                    ) : (
                      <div
                        className={`ach-bar-fill${done ? " ach-bar-done" : ""}`}
                        style={{ width: `${done ? 100 : pct}%` }}
                      />
                    )}
                  </div>
                  {!done && !frozen && (
                    <div className="ach-bar-count">
                      {val.toLocaleString("ru-RU")} / {a.threshold.toLocaleString("ru-RU")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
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
        className="help-modal ach-modal"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="help-modal-header">
          <h3 className="help-modal-title">🏅 Достижения</h3>
          <button className="help-modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="ach-header-divider" />
        <AchievementsPanel
          warehouseUsed={warehouseUsed}
          warehouseCapacity={warehouseCapacity}
          onClaimed={onClaimed}
        />
      </motion.div>
    </motion.div>
  );
}
