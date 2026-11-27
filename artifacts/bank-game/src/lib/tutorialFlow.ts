/**
 * Live farm tutorial: Max's speech on the plant step, then warehouse,
 * capital, apple tree, factory, and yard. Finishes only through
 * finishV3FarmTutorial.
 */

import type {
  EconomyV3RootKind,
  EconomyV3RootsState,
} from "@/lib/api";

/** Legacy local minigame duration (v3 uses server session preset). */
export const TUTORIAL_ACTIVITY_DURATION_SEC = 10;

/** Matches server V3_TUTORIAL_ROOT_SECONDS — two 5s cells (10s activities). */
export const TUTORIAL_V3_ROOT_SECONDS = 10;

/**
 * v3 Care minigame length = collected reserve (session preset).
 * Tutorial no longer hard-locks 10s when the player gathered more.
 */
export function resolveV3CareMinigameDurationSec(
  v3CarePresetSeconds: number | null | undefined,
  tutorialDone: boolean,
): number {
  const n = Math.floor(Number(v3CarePresetSeconds) || 0);
  if (n >= 5) return n;
  return tutorialDone ? 5 : TUTORIAL_ACTIVITY_DURATION_SEC;
}

/**
 * After tutorial dismiss: drop Care checkmarks/session so activity cards show
 * reserve seconds again ("0 с") instead of completed ticks.
 */
export function clearV3CareUiAfterTutorial(
  v3Roots: EconomyV3RootsState | null | undefined,
): EconomyV3RootsState | null {
  if (!v3Roots || v3Roots.enabled !== true) return v3Roots ?? null;
  const emptyAct = {
    completed: false,
    presetSeconds: null as number | null,
    skill: null as number | null,
  };
  return {
    ...v3Roots,
    careSession: {
      ...v3Roots.careSession,
      activity: null,
      presetSeconds: null,
      startedAt: null,
      status: null,
      skill: null,
      finishedAt: null,
      active: false,
    },
    careCycle: {
      ...v3Roots.careCycle,
      startedAt: null,
      completedAt: null,
      finishedAt: null,
      status: null,
      allCompleted: false,
      readyToFinish: false,
      totalPresetSeconds: null,
      averageSkill: null,
      activities: {
        water: { ...emptyAct },
        sun: { ...emptyAct },
        fertilizer: { ...emptyAct },
      },
      rewardPreview: {
        available: false,
        xp: 0,
        apples: 0,
        treeGrowth: 0,
        income: { base: 0, bonus: 0, total: 0 },
      },
      claim: {
        claimed: false,
        claimedAt: null,
        xp: 0,
        treeGrowth: 0,
        income: { base: 0, bonus: 0, total: 0 },
      },
    },
  };
}

/**
 * Orphan post-tutorial Care checkmarks: empty reserves + leftover activity
 * ticks with no live session/cycle. Must NOT run for a real Care trio
 * (reserves spent → pending ack / «Уход» / claim) — a poll wipe there
 * blocked acknowledge and the reward queue.
 */
export function shouldClearStaleV3CareUiAfterTutorial(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  if (!v3Roots || v3Roots.enabled !== true) return false;
  const kinds = ["water", "sun", "fertilizer"] as const;
  const reservesEmpty = kinds.every(
    (k) => Math.max(0, Math.floor(Number(v3Roots.reserves?.[k]?.seconds) || 0)) === 0,
  );
  if (!reservesEmpty) return false;

  // Live Care — never wipe on poll.
  const sessionStatus = v3Roots.careSession?.status;
  if (
    v3Roots.careSession?.active === true ||
    sessionStatus === "active" ||
    sessionStatus === "completed"
  ) {
    return false;
  }
  const cycleStatus = v3Roots.careCycle?.status;
  if (
    cycleStatus === "in_progress" ||
    cycleStatus === "ready" ||
    cycleStatus === "finished" ||
    v3Roots.careCycle?.readyToFinish === true
  ) {
    return false;
  }

  // Orphan checkmarks only (no live session / cycle status).
  return kinds.some(
    (k) => v3Roots.careCycle?.activities?.[k]?.completed === true,
  );
}

/** Live farm tutorial stays on the plant step until finishV3FarmTutorial. */
export type TutorialStep = "plant-sprout" | null;

export const V3_TUTORIAL_ROOT_ORDER: EconomyV3RootKind[] = [
  "water",
  "sun",
  "fertilizer",
];

export type V3TutorialActivitiesCompleted = {
  water: boolean;
  sun: boolean;
  fertilizer: boolean;
};

/** Source of truth: careCycle.activities.*.completed */
export function getV3CareActivitiesCompleted(
  v3Roots: EconomyV3RootsState | null | undefined,
): V3TutorialActivitiesCompleted {
  const acts = v3Roots?.careCycle?.activities;
  return {
    water: acts?.water?.completed === true,
    sun: acts?.sun?.completed === true,
    fertilizer: acts?.fertilizer?.completed === true,
  };
}

export function areAllV3CareActivitiesCompleted(
  completed: V3TutorialActivitiesCompleted,
): boolean {
  return completed.water && completed.sun && completed.fertilizer;
}

/**
 * Soft recommendation pulse only (Water → Sun → Fertilizer among remaining).
 * Must never gate clicks / disabled.
 */
export function tutorialRecommendedV3Activity(
  completed: V3TutorialActivitiesCompleted,
): EconomyV3RootKind | null {
  for (const kind of V3_TUTORIAL_ROOT_ORDER) {
    if (!completed[kind]) return kind;
  }
  return null;
}

/**
 * Max's farm tutorial stays on plant-sprout, so Care buttons stay grey
 * until the tutorial is finished. Live play (tutorialDone) is never locked.
 */
export function isV3TutorialActivitiesInteractionLocked(
  step: TutorialStep,
  tutorialDone: boolean,
): boolean {
  if (tutorialDone) return false;
  return step === "plant-sprout";
}

/** One root cell — keep at 5s so 10s fill lights two segments. */
const TUTORIAL_SEGMENT_SECONDS = 5;

/** Patch one root's energy locally (staged intro fill — UI source of truth). */
export function withTutorialRootSeconds(
  snap: EconomyV3RootsState,
  kind: EconomyV3RootKind,
  seconds: number,
): EconomyV3RootsState {
  const capacity = Math.max(
    1,
    Math.floor(Number(snap.roots[kind]?.capacitySeconds) || 25),
  );
  const sec = Math.max(0, Math.min(capacity, Number(seconds) || 0));
  const fullSegments = Math.floor(sec / TUTORIAL_SEGMENT_SECONDS);
  const partialSegmentSeconds = sec % TUTORIAL_SEGMENT_SECONDS;
  return {
    ...snap,
    roots: {
      ...snap.roots,
      [kind]: {
        ...snap.roots[kind],
        seconds: sec,
        fullSegments,
        partialSegmentSeconds,
        fillFraction: sec / capacity,
        playableFromRoot: sec >= TUTORIAL_V3_ROOT_SECONDS,
      },
    },
  };
}

/**
 * After collect/transfer (or prepare all): keep fuller fills on roots that are
 * not yet transferred so a stale 5s DB grant cannot snap two-cell siblings to one.
 *
 * Important: when the third root is collected the server clears `transferredRoots`
 * (cycle complete). Treat root emptied into a non-zero reserve as collected so we
 * never resurrect the last root's local two-cell fill.
 */
export function mergeTutorialRootsPreserveFill(
  local: EconomyV3RootsState,
  server: EconomyV3RootsState,
): EconomyV3RootsState {
  const transferred = new Set([
    ...(server.generation?.transferredRoots ?? []),
    ...(local.generation?.transferredRoots ?? []),
  ]);
  let roots = { ...server.roots };
  for (const kind of V3_TUTORIAL_ROOT_ORDER) {
    const serverRoot = server.roots[kind];
    const serverSec = Number(serverRoot?.seconds) || 0;
    const reserveSec = Number(server.reserves?.[kind]?.seconds) || 0;
    const collected =
      transferred.has(kind) ||
      serverRoot?.transferred === true ||
      (serverSec <= 0 && reserveSec > 0);
    if (collected) {
      roots = { ...roots, [kind]: serverRoot };
      continue;
    }
    const localSec = Number(local.roots[kind]?.seconds) || 0;
    // A local 5s or 10s is the retired intro grant. Do not paint it back
    // over the server. Rocket rows (above 10s) still survive a lagging poll.
    if (
      localSec > serverSec &&
      localSec !== TUTORIAL_SEGMENT_SECONDS &&
      localSec !== TUTORIAL_V3_ROOT_SECONDS
    ) {
      roots = withTutorialRootSeconds(
        { ...server, roots },
        kind,
        localSec,
      ).roots;
    }
  }
  return { ...server, roots };
}

export function tutorialStepAfterWelcome(_useV3: boolean): TutorialStep {
  return "plant-sprout";
}

/** Icon key for tutorial overlay card (rendered in GamePage). */
export type V3TutorialOverlayIcon =
  | "water"
  | "sun"
  | "fertilizer"
  | "wait"
  | "energy"
  | "plant"
  | "vault"
  | "care"
  | "reward";

/**
 * Welcome-plan icon colors — also tint every matching tutorial hint card
 * (icon + title + subtitle).
 */
export const TUTORIAL_PLAN_ICON_COLORS = {
  plant: "#166534",
  /** Clock / wait beat — distinct from plant green. */
  wait: "#0f766e",
  energy: "#c9920a",
  care: "#92400e",
} as const;

export type V3TutorialOverlayConfig = {
  icon: V3TutorialOverlayIcon;
  text: string;
  hint: string;
  /** Ink for icon + title + hint — same as welcome-plan step color. */
  accent: string;
};

export const V3_TUTORIAL_FARMER_SPEECH: readonly V3TutorialOverlayConfig[] = [
  {
    icon: "plant",
    text: "Здравствуйте! Добро пожаловать в Kapitsa — Вашу собственную ферму, где Вы сможете развивать хозяйство и получать реальный доход. Меня зовут Макс! Давайте начнём!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Сейчас познакомимся с капиталом! Чем больше его вложено в объект, тем быстрее копится энергия. Капитал можно распределять между постройками фермы.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Для управления капиталом нам понадобится сейф. Давайте его построим!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "В сейфе можно увидеть общий капитал и выбирать, в какие постройки его направить.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Теперь построим склад! Здесь мы будем создавать шестерёнки, которые увеличивают вместимость хранилища.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
];

/** Inside the warehouse, after it is built. Capital first, then gears. */
export const V3_TUTORIAL_WAREHOUSE_TOUR: readonly V3TutorialOverlayConfig[] = [
  {
    icon: "vault",
    text: "Здесь отображается вложенный капитал и накопление энергии. Песочные часы показывают время накопления, а ячейки — запас энергии.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Также показан прогресс до следующей шестерёнки. Во вкладке «Ресурсы» Вы найдёте количество предметов своей фермы.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
];

/** Stage 7, on the farm after the warehouse tour. One line at a time. */
export const V3_TUTORIAL_VAULT_REDISTRIBUTE: readonly V3TutorialOverlayConfig[] = [
  {
    icon: "vault",
    text: "Попробуем распределить капитал! Переведите всю доступную сумму в склад.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Отлично! Теперь склад накапливает энергию быстрее. Золотистые часы и ячейки показывают, что здесь работает Ваш капитал.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Не будем ждать! Нажмите на ракету, чтобы ускорить накопление энергии, а затем соберите её из ячеек.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Теперь создадим шестерёнки! Соединяйте минимум три одинаковые шестерёнки по горизонтали или вертикали в ряд.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "vault",
    text: "Отлично! Заберите шестерёнку и денежный бонус. А теперь посадим яблоню!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
];

/** Stage 7 replica that sends the player to the warehouse rocket. */
export const V3_TUTORIAL_ROCKET_SPEECH_INDEX = 2;
/** Stage 7 replica shown after «Создать», before the gear minigame. */
export const V3_TUTORIAL_GEAR_BRIEF_INDEX = 3;
/** Stage 7 replica shown only after the gear minigame finishes successfully. */
export const V3_TUTORIAL_GEAR_REWARD_INDEX = 4;

/**
 * Stage 8, after the apple tree is built.
 * Replica 1 sends the player to move the safe into the tree.
 * Replica 2 says the capital is in the tree and to open it.
 * Replica 3 introduces catching suns and the care button.
 */
export const V3_TUTORIAL_APPLE_TREE: readonly V3TutorialOverlayConfig[] = [
  {
    icon: "vault",
    text: "Теперь Вы уже знаете, как работает капитал. Переведите его в яблоню!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Готово! Откройте яблоню — посмотрим, как выращивать яблоки.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Для выращивания яблок нужно ловить солнышки! Ускорьте накопление энергии, соберите её из ячеек и нажмите «Ухаживать».",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
];

/**
 * Stage 9. Replica 1 waits until the player builds the factory.
 * Replica 2 sends capital into that factory. Replica 3 opens the juice activity.
 * Index `length` is the slot prepared for a later speech.
 */
export const V3_TUTORIAL_FACTORY: readonly V3TutorialOverlayConfig[] = [
  {
    icon: "plant",
    text: "Отлично! Вы собрали первые яблоки. Теперь построим завод и превратим их в яблочный сок!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Переведите доступный капитал в завод, как мы делали с предыдущими постройками.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Для производства сока нужны три яблока. Они у нас есть! Ускорьте накопление энергии, соберите её и загрузите яблоки в завод. Затем запускайте производство и ловите как можно больше капель сока!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
];

/**
 * Stage 10. Replica 1 appears with the factory reward and waits for the yard.
 * Replicas 2 and 3 can move on at once.
 * Replica 4 opens the yard activity. Its forward arrow stays locked.
 * Stage 11 is the last line: it appears only after the yard reward is claimed,
 * and its forward arrow finishes the tutorial.
 */
export const V3_TUTORIAL_DVORISHCHE: readonly V3TutorialOverlayConfig[] = [
  {
    icon: "plant",
    text: "Отлично! Остался последний объект нашей фермы — давайте построим дворище!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Дворище — особая постройка. Оно не производит ресурсы, а помогает сохранить часть потенциального дохода.",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Если энергия в постройке с капиталом достигла максимума, часть дальнейшего дохода накапливается во дворище. Но регулярный сбор энергии выгоднее — так Вы заработаете больше!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Пора навести порядок! Ускорьте накопление энергии, соберите её и нажмите «Убраться». Ловите как можно больше паутинок!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
  {
    icon: "plant",
    text: "Ура! Вы освоили все объекты фермы и готовы развивать её самостоятельно. Обучение завершено!",
    hint: "",
    accent: TUTORIAL_PLAN_ICON_COLORS.plant,
  },
];

/** Stage 11. Forward on this line finishes the tutorial. */
export const V3_TUTORIAL_FARM_COMPLETE_INDEX =
  V3_TUTORIAL_DVORISHCHE.length - 1;

/** Stage 10 replica with the yard rocket, energy cells, and «Убраться». */
export const V3_TUTORIAL_YARD_ACTION_INDEX =
  V3_TUTORIAL_FARM_COMPLETE_INDEX - 1;

export const V3_WAREHOUSE_TOUR_BEATS = [
  "capital",
  "energy",
] as const;

export type V3WarehouseTourBeat = (typeof V3_WAREHOUSE_TOUR_BEATS)[number];

export const V3_TUTORIAL_PLANT_SPROUT_OVERLAY: V3TutorialOverlayConfig =
  V3_TUTORIAL_FARMER_SPEECH[0];

/**
 * Level badge, number and XP bar.
 * Hidden until the lesson has stored XP. Level 1 at 0 XP is not a reveal.
 * After the lesson, the main game always shows it.
 * A reward already playing this visit stays visible before the next state read.
 */
export function tutorialLevelHudVisible(input: {
  tutorialDone: boolean;
  sessionReveal: boolean;
  playerXp: unknown;
}): boolean {
  if (input.tutorialDone === true) return true;
  if (input.sessionReveal === true) return true;
  const xp =
    typeof input.playerXp === "number"
      ? input.playerXp
      : Number(input.playerXp);
  return Number.isFinite(xp) && xp > 0;
}

/** Max's plant-sprout card. Other stages use their own speech arrays. */
export function v3TutorialOverlayConfig(
  step: TutorialStep,
  options?: {
    /** plant-sprout: which of Max's messages is on screen. */
    farmerSpeechIndex?: number;
  },
): V3TutorialOverlayConfig | null {
  if (step !== "plant-sprout") return null;
  const page = options?.farmerSpeechIndex ?? 0;
  const last = V3_TUTORIAL_FARMER_SPEECH.length - 1;
  return V3_TUTORIAL_FARMER_SPEECH[Math.min(Math.max(page, 0), last)];
}
