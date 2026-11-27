import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";

export const SHOP_ITEMS = [
  { id: "flowers",   name: "Цветы",   emoji: "🌸", desc: "Расцветут у кустов по обе стороны", price: 30 },
  { id: "birds",     name: "Птицы",   emoji: "🐦", desc: "Полетят над деревом в небе",         price: 50 },
  { id: "butterfly", name: "Бабочка", emoji: "🦋", desc: "Порхает рядом с деревом", price: 70 },
] as const;

export type ShopItemId = typeof SHOP_ITEMS[number]["id"];

interface Props {
  onClose: () => void;
  totalApples: number;
  purchasedItems: string[];
  onPurchase: (itemId: ShopItemId, newApples: number, newItems: string[]) => void;
}

export default function ShopModal({ onClose, totalApples, purchasedItems }: Props) {
  const [error, setError] = useState<string | null>(null);

  function handleBuy(_itemId: ShopItemId, price: number) {
    if (totalApples < price) return;
    setError("Магазин сейчас недоступен");
  }

  return (
    <div className="help-overlay" onClick={onClose}>
      <motion.div
        className="help-modal ach-modal"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="help-modal-header">
          <h3 className="help-modal-title">🛒 Магазин</h3>
          <button className="help-modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="ach-header-divider" />

        <div className="shop-balance-row">
          <span className="shop-balance-icon">🍎</span>
          <span className="shop-balance-count">{totalApples}</span>
          <span className="shop-balance-label">яблок</span>
        </div>

        {error && <p className="shop-error">{error}</p>}

        <div className="shop-items-list">
          {SHOP_ITEMS.map(item => {
            const owned  = purchasedItems.includes(item.id);
            const canBuy = !owned && totalApples >= item.price;
            return (
              <div key={item.id} className={`shop-item${owned ? " shop-item-owned" : ""}`}>
                <span className="shop-item-emoji">{item.emoji}</span>
                <div className="shop-item-info">
                  <span className="shop-item-name">{item.name}</span>
                  <span className="shop-item-desc">{item.desc}</span>
                </div>
                <div className="shop-item-action">
                  {owned ? (
                    <span className="shop-item-owned-label">В саду</span>
                  ) : (
                    <button
                      className="shop-buy-btn"
                      disabled={!canBuy}
                      onClick={() => handleBuy(item.id, item.price)}
                    >
                      {`${item.price} 🍎`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
