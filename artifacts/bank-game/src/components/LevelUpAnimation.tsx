import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import levelIsland1Url from "@/assets/level-island-1.webp";
import levelIsland2Url from "@/assets/level-island-2.webp";
import levelIsland3Url from "@/assets/level-island-3.webp";
import levelIsland4Url from "@/assets/level-island-4.webp";
import levelIsland5Url from "@/assets/level-island-5.webp";
import levelIsland6Url from "@/assets/level-island-6.webp";
import levelIsland7Url from "@/assets/level-island-7.webp";
import levelIsland8Url from "@/assets/level-island-8.webp";
import levelIsland9Url from "@/assets/level-island-9.webp";
import levelIsland10Url from "@/assets/level-island-10.webp";

interface Props {
  newLevel: number;
  onComplete: () => void;
}

const LEVEL_ISLAND_ART: Record<number, string> = {
  1: levelIsland1Url,
  2: levelIsland2Url,
  3: levelIsland3Url,
  4: levelIsland4Url,
  5: levelIsland5Url,
  6: levelIsland6Url,
  7: levelIsland7Url,
  8: levelIsland8Url,
  9: levelIsland9Url,
  10: levelIsland10Url,
};

const PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  angle: (i / 12) * 360,
  distance: 55 + Math.random() * 30,
  delay: Math.random() * 0.15,
}));

export default function LevelUpAnimation({ newLevel, onComplete }: Props) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const islandArtUrl = LEVEL_ISLAND_ART[newLevel] ?? null;
  useEffect(() => {
    const t = setTimeout(() => onCompleteRef.current(), 1600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      className="levelup-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {PARTICLES.map(p => (
        <motion.div
          key={p.id}
          className="levelup-particle"
          initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          animate={{
            opacity: 0,
            x: Math.cos((p.angle * Math.PI) / 180) * p.distance,
            y: Math.sin((p.angle * Math.PI) / 180) * p.distance,
            scale: 0.4,
          }}
          transition={{ duration: 0.9, delay: p.delay, ease: "easeOut" }}
        />
      ))}

      <motion.div
        className="levelup-badge"
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 1.18, 1], opacity: [0, 1, 1] }}
        transition={{ duration: 0.55, times: [0, 0.6, 1], ease: "easeOut" }}
      >
        {islandArtUrl ? (
          <img
            className="levelup-island"
            src={islandArtUrl}
            alt=""
            draggable={false}
          />
        ) : null}
        <span className="levelup-title">Новое достижение!</span>
        <span className="levelup-number">Уровень {newLevel}</span>
      </motion.div>
    </motion.div>
  );
}
