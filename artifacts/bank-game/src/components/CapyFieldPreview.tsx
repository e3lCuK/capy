/**
 * Dev-only view of the pen on the real field layers.
 * Open /?capyField=1 — it does not sign in and does not write to the database.
 * The pose buttons park the capybara in the center so the clips can be compared.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import CapyEnclosure from "@/components/CapyEnclosure";
import type { CapyHold } from "@/lib/capyArt";
import Factory from "@/components/Factory";
import FieldFences from "@/components/FieldFences";
import FieldGrass from "@/components/FieldGrass";
import FieldGroveTrees from "@/components/FieldGroveTrees";
import FieldLogs from "@/components/FieldLogs";
import FieldPathLayer from "@/components/FieldPathLayer";
import FieldRocks from "@/components/FieldRocks";
import FieldStumps from "@/components/FieldStumps";
import FieldStubLots from "@/components/FieldStubLots";
import GameAreaBg from "@/components/GameAreaBg";
import { CAPY_ENCLOSURE_CELL } from "@/lib/capyEnclosure";
import { fieldIsoCssVars } from "@/lib/fieldIsoObjects";
import {
  fieldCameraForCenter,
  worldYFromBottom,
  type FieldCamera,
} from "@/lib/fieldWorld";
import { cellCenter } from "@/lib/isoGrid";

const SCALES = [0.65, 1, 1.25] as const;

const HOLDS: { id: CapyHold; label: string }[] = [
  { id: "idle", label: "ожидание" },
  { id: "left", label: "влево" },
  { id: "right", label: "вправо" },
  { id: "up", label: "вверх" },
  { id: "eat", label: "яблоко" },
  { id: "drink", label: "сок" },
];

function holdFromQuery(): CapyHold | null {
  const value = new URLSearchParams(window.location.search).get("capyPose");
  return HOLDS.some((item) => item.id === value) ? (value as CapyHold) : null;
}

export default function CapyFieldPreview() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [hold, setHold] = useState<CapyHold | null>(holdFromQuery);
  const [camera, setCamera] = useState<FieldCamera>({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const fit = () => {
      const rect = frame.getBoundingClientRect();
      const anchor = cellCenter(
        CAPY_ENCLOSURE_CELL.cellX,
        CAPY_ENCLOSURE_CELL.cellY,
      );
      setCamera(
        fieldCameraForCenter(
          { x: anchor.x, y: worldYFromBottom(anchor.bottom) },
          rect.width,
          rect.height,
          scale,
        ),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [scale]);

  return (
    <div className="capy-field-preview">
      <div className="capy-field-preview-bar">
        {SCALES.map((value) => (
          <button
            key={value}
            type="button"
            data-capy-zoom={value}
            aria-pressed={scale === value}
            onClick={() => setScale(value)}
          >
            {value}
          </button>
        ))}
        <button type="button" aria-pressed={hold === null} onClick={() => setHold(null)}>
          ход
        </button>
        {HOLDS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-capy-hold={item.id}
            aria-pressed={hold === item.id}
            onClick={() => setHold(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        ref={frameRef}
        className="game-area kapitsa-stage game-area--v3-roots"
        data-field-layout="desktop"
        data-capy-field-preview="true"
        style={
          {
            ...fieldIsoCssVars(),
            "--field-camera-x": `${camera.x}px`,
            "--field-camera-y": `${camera.y}px`,
            "--field-camera-scale": String(scale),
          } as CSSProperties
        }
      >
        <div className="field-world" data-field-world="true">
          <div className="field-world-scale" data-field-world-scale="true">
            <GameAreaBg />
            <FieldPathLayer />
            <FieldGrass />
            <FieldLogs />
            <FieldStumps />
            <FieldRocks />
            <FieldGroveTrees />
            <FieldFences />
            <FieldStubLots />
            <Factory stage={1} />
            <CapyEnclosure hold={hold} />
          </div>
        </div>
      </div>
    </div>
  );
}
