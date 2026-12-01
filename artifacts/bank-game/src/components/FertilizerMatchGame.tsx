import { useState, useEffect, useRef } from "react";
import { minigameSkillPercent, fertilizerMaxMatchesForDuration } from "@/lib/minigameSkill";
import headerGearArtUrl from "@/assets/activity-gear-banner.webp";
import hourglassArtUrl from "@/assets/warehouse-energy-hourglass.webp";
import gearMoveHintArrowUrl from "@/assets/hint-arrow.webp";
import matchGearRedUrl from "@/assets/match-gear-red.webp";
import matchGearOrangeUrl from "@/assets/match-gear-orange.webp";
import matchGearBrownUrl from "@/assets/match-gear-brown.webp";
import matchGearGreenUrl from "@/assets/match-gear-green.webp";
import matchGearPurpleUrl from "@/assets/match-gear-purple.webp";

/**
 * Match-3 gear activity. The old granule card is gone.
 */

interface Props {
  onComplete: (skillScore: number, count: number) => void;
  bonusSeconds?: number;
  /** Economy v2: absolute duration in whole seconds (overrides 15 + bonus). */
  durationSec?: number;
  /** Tutorial only: point at a swap that lines up three gears. */
  showMoveHints?: boolean;
}

const GRID = 5;
const TYPES = 5;

const COLORS = ["green", "brown", "yellow", "blue", "purple"] as const;
type Color = (typeof COLORS)[number];
type Grid = (Color | null)[][];

/** Tile key → painted gear. Keys stay the match-3 ids; files are the visible hues. */
const MATCH_GEAR_ART: Record<Color, string> = {
  blue: matchGearRedUrl,
  brown: matchGearOrangeUrl,
  yellow: matchGearBrownUrl,
  green: matchGearGreenUrl,
  purple: matchGearPurpleUrl,
};

interface Result {
  matchCount: number;
  skillScore: number;
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const rand = (): Color => COLORS[Math.floor(Math.random() * TYPES)];

function clone(g: Grid): Grid { return g.map(r => [...r]); }

function swapCells(g: Grid, r1: number, c1: number, r2: number, c2: number): Grid {
  const n = clone(g);
  [n[r1][c1], n[r2][c2]] = [n[r2][c2], n[r1][c1]];
  return n;
}

function findMatches(g: Grid): { cells: Set<string>; events: number } {
  const cells = new Set<string>();
  let events = 0;

  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID - 2; c++) {
      const v = g[r][c];
      if (!v || g[r][c + 1] !== v || g[r][c + 2] !== v) continue;
      let len = 3;
      while (c + len < GRID && g[r][c + len] === v) len++;
      for (let i = 0; i < len; i++) cells.add(`${r},${c + i}`);
      events++;
      c += len - 1;
    }
  }

  for (let c = 0; c < GRID; c++) {
    for (let r = 0; r < GRID - 2; r++) {
      const v = g[r][c];
      if (!v || g[r + 1][c] !== v || g[r + 2][c] !== v) continue;
      let len = 3;
      while (r + len < GRID && g[r + len][c] === v) len++;
      for (let i = 0; i < len; i++) cells.add(`${r + i},${c}`);
      events++;
      r += len - 1;
    }
  }

  return { cells, events };
}

function hasMove(g: Grid): boolean {
  return findHintMoves(g).length > 0;
}

type HintDir = "right" | "left" | "down" | "up";
type HintMove = { r: number; c: number; dir: HintDir };

function hintDir(fromR: number, fromC: number, toR: number, toC: number): HintDir {
  if (toC > fromC) return "right";
  if (toC < fromC) return "left";
  if (toR > fromR) return "down";
  return "up";
}

/** How long a line the gear forms after it lands. */
function landedLine(g: Grid, r: number, c: number): number {
  const color = g[r]?.[c];
  if (!color) return 0;
  let horizontal = 1;
  for (let i = c - 1; i >= 0 && g[r][i] === color; i -= 1) horizontal += 1;
  for (let i = c + 1; i < GRID && g[r][i] === color; i += 1) horizontal += 1;
  let vertical = 1;
  for (let i = r - 1; i >= 0 && g[i][c] === color; i -= 1) vertical += 1;
  for (let i = r + 1; i < GRID && g[i][c] === color; i += 1) vertical += 1;
  return Math.max(horizontal, vertical);
}

/**
 * Arrow from the gear the player should drag to the cell where it completes a row.
 * A swap of two neighbours is one move; the arrow follows the gear that joins the line.
 */
function orientSwap(
  g: Grid,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
): HintMove | null {
  const swapped = swapCells(g, r1, c1, r2, c2);
  const { cells } = findMatches(swapped);
  if (cells.size === 0) return null;
  const firstJoins = cells.has(`${r2},${c2}`);
  const secondJoins = cells.has(`${r1},${c1}`);
  if (!firstJoins && !secondJoins) return null;
  const moveFirst = !secondJoins || landedLine(swapped, r2, c2) >= landedLine(swapped, r1, c1);
  return moveFirst
    ? { r: r1, c: c1, dir: hintDir(r1, c1, r2, c2) }
    : { r: r2, c: c2, dir: hintDir(r2, c2, r1, c1) };
}

function findHintMoves(g: Grid): HintMove[] {
  const moves: HintMove[] = [];
  for (let r = 0; r < GRID; r += 1) {
    for (let c = 0; c < GRID; c += 1) {
      if (!g[r][c]) continue;
      if (c + 1 < GRID && g[r][c + 1]) {
        const move = orientSwap(g, r, c, r, c + 1);
        if (move) moves.push(move);
      }
      if (r + 1 < GRID && g[r + 1][c]) {
        const move = orientSwap(g, r, c, r + 1, c);
        if (move) moves.push(move);
      }
    }
  }
  return moves;
}

function applyGravity(g: Grid): Grid {
  const n = clone(g);
  for (let c = 0; c < GRID; c++) {
    const tiles: Color[] = [];
    for (let r = GRID - 1; r >= 0; r--) if (n[r][c]) tiles.push(n[r][c]!);
    for (let r = GRID - 1; r >= 0; r--) n[r][c] = tiles.length > 0 ? tiles.shift()! : rand();
  }
  return n;
}

function makeGrid(): Grid {
  let g: Grid = [];
  let tries = 0;
  do {
    g = Array.from({ length: GRID }, () => Array.from({ length: GRID }, rand));
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const hBad = c >= 2 && g[r][c] === g[r][c - 1] && g[r][c] === g[r][c - 2];
          const vBad = r >= 2 && g[r][c] === g[r - 1][c] && g[r][c] === g[r - 2][c];
          if (!hBad && !vBad) continue;
          const forbid = new Set<Color>();
          if (hBad) forbid.add(g[r][c - 1]!);
          if (vBad) forbid.add(g[r - 1][c]!);
          const opts = COLORS.filter(x => !forbid.has(x));
          g[r][c] = opts[Math.floor(Math.random() * opts.length)];
          changed = true;
        }
      }
    }
    tries++;
  } while (!hasMove(g) && tries < 200);
  return g;
}

export default function FertilizerMatchGame({
  onComplete,
  bonusSeconds = 0,
  durationSec,
  showMoveHints = false,
}: Props) {
  const resolvedSec = durationSec != null ? Math.max(1, Math.floor(durationSec)) : 15 + bonusSeconds;
  const totalMs = resolvedSec * 1000;
  const maxMatches = fertilizerMaxMatchesForDuration(resolvedSec);
  const [grid, setGrid] = useState<Grid>(() => makeGrid());
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [highlighted, setHighlighted] = useState<Set<string>>(new Set());
  const [matchCount, setMatchCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(totalMs);
  const [gameOver, setGameOver] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const gridRef = useRef<Grid>(grid);
  const matchRef = useRef(0);
  const doneRef = useRef(false);
  const procRef = useRef(false);
  const onDoneRef = useRef(onComplete);
  useEffect(() => { onDoneRef.current = onComplete; }, [onComplete]);
  const hintMoves =
    showMoveHints && !gameOver && !processing ? findHintMoves(grid) : [];
  const hintMove = hintMoves[0] ?? null;

  function forceClose() {
    endGame();
  }

  function endGame() {
    if (doneRef.current) return;
    doneRef.current = true;
    procRef.current = false;
    setGameOver(true);
    setProcessing(false);
    const m = matchRef.current;
    const skillScore = minigameSkillPercent(m, maxMatches);
    setResult({ matchCount: m, skillScore });
  }

  function handleContinue(skillScore: number, count: number) {
    onDoneRef.current(skillScore, count);
  }

  useEffect(() => {
    if (gameOver) return;
    const id = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 100) { clearInterval(id); return 0; }
        return t - 100;
      });
    }, 100);
    return () => clearInterval(id);
  }, [gameOver]);

  useEffect(() => {
    if (timeLeft === 0 && !doneRef.current) endGame();
  }, [timeLeft]);

  async function resolveChains(g: Grid, m: number) {
    let cur = g;
    let count = m;

    while (true) {
      const { cells, events } = findMatches(cur);
      if (cells.size === 0) break;

      const newCount = count + events;
      matchRef.current = newCount;
      count = newCount;
      setMatchCount(newCount);

      setHighlighted(cells);
      await sleep(220);

      const ng = clone(cur);
      cells.forEach(k => {
        const [r, c] = k.split(",").map(Number);
        ng[r][c] = null;
      });
      setHighlighted(new Set());
      cur = ng;
      setGrid(clone(cur));
      await sleep(80);

      cur = applyGravity(cur);
      gridRef.current = cur;
      setGrid(clone(cur));
      await sleep(150);

      if (!hasMove(cur)) {
        cur = makeGrid();
        gridRef.current = cur;
        setGrid(clone(cur));
        await sleep(200);
      }
    }

    if (!hasMove(cur)) {
      cur = makeGrid();
      gridRef.current = cur;
      setGrid(clone(cur));
    }

    procRef.current = false;
    setProcessing(false);
  }

  function handleClick(r: number, c: number) {
    if (doneRef.current || procRef.current) return;

    if (!selected) {
      setSelected([r, c]);
      return;
    }

    const [sr, sc] = selected;

    if (sr === r && sc === c) {
      setSelected(null);
      return;
    }

    if (Math.abs(sr - r) + Math.abs(sc - c) !== 1) {
      setSelected([r, c]);
      return;
    }

    setSelected(null);

    const orig = gridRef.current;
    const swapped = swapCells(orig, sr, sc, r, c);
    const { cells } = findMatches(swapped);

    if (cells.size === 0) {
      procRef.current = true;
      setProcessing(true);
      setGrid(swapped);
      setTimeout(() => {
        setGrid(clone(orig));
        procRef.current = false;
        setProcessing(false);
      }, 280);
      return;
    }

    procRef.current = true;
    setProcessing(true);
    gridRef.current = swapped;
    setGrid(clone(swapped));
    setTimeout(() => resolveChains(swapped, matchRef.current), 50);
  }

  const closeGame = () =>
    result
      ? handleContinue(result.skillScore, result.matchCount)
      : forceClose();

  const gridView = (
      <div className={`m3-grid${processing ? " m3-busy" : ""}`}>
        {grid.map((row, r) =>
          row.map((cell, c) => {
            const key = `${r},${c}`;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isHi = highlighted.has(key);
            return (
              <button
                key={key}
                className={`m3-cell${isSel ? " m3-sel" : ""}${isHi ? " m3-hi" : ""}${
                  hintMove && hintMove.r === r && hintMove.c === c
                    ? " m3-cell--hint"
                    : ""
                }`}
                onClick={() => handleClick(r, c)}
                disabled={gameOver}
              >
                {cell && (
                  <div className="m3-tile m3-tile--gear">
                    <img
                      className="m3-gear-art"
                      data-match-gear={cell}
                      src={MATCH_GEAR_ART[cell]}
                      alt=""
                      draggable={false}
                    />
                  </div>
                )}
                {hintMove && hintMove.r === r && hintMove.c === c ? (
                  <span
                    className={`m3-move-hint m3-move-hint--${hintMove.dir}`}
                    data-gear-move-hint={hintMove.dir}
                    aria-hidden="true"
                  >
                    <img src={gearMoveHintArrowUrl} alt="" draggable={false} />
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>
  );

  const secs = Math.ceil(timeLeft / 1000);
  const pct = Math.max(0, (timeLeft / totalMs) * 100);
  return (
      <div className="mini-game-card mini-game-card--gears" data-gear-activity="true">
        <div className="gear-activity-banner">
          <h2 className="gear-activity-banner-title">Сбор шестерёнок</h2>
          <button
            type="button"
            className="gear-activity-close"
            aria-label="Закрыть"
            onClick={closeGame}
          />
        </div>
        <div className="gear-activity-sheet">
          <div className="gear-activity-hud">
            <img className="gear-activity-hourglass" src={hourglassArtUrl} alt="" draggable={false} />
            <span className="gear-activity-time">{secs}с</span>
            <div className="gear-activity-track" style={{ background: "#e4e6ea" }}>
              <div className="gear-activity-fill" style={{ width: `${pct}%`, background: "#8d95a3" }} />
            </div>
            <div className="gear-activity-score">
              <img src={headerGearArtUrl} alt="" draggable={false} />
              <span>{matchCount}</span>
            </div>
          </div>
          {gridView}
        </div>
        <img className="gear-activity-banner-art" src={headerGearArtUrl} alt="" draggable={false} />
        {gameOver && result && (
          <div
            className="mini-game-result"
            style={{ background: "rgba(255, 251, 235, 0.97)" }}
            onClick={() => handleContinue(result.skillScore, result.matchCount)}
          >
            <span className="mini-game-result-emoji" aria-hidden="true">
              <img src={headerGearArtUrl} alt="" width={56} height={56} draggable={false} />
            </span>
            <p className="mini-game-result-count" style={{ color: "#6d7d9e" }}>
              Собрано: {result.matchCount}
            </p>
          </div>
        )}
      </div>
  );
}
