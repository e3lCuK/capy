import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, MotionConfig, useAnimation } from "framer-motion";
import {
  UserState,
  DEFAULT_CAPITAL,
  formatRub,
  formatLbLoginDays,
  applyTreeGrowth,
  isSessionLocked,
  getNextSessionTime,
  getSessionActionsLeft,
  getStreakBonusSeconds,
  getVisitRewardCalendarState,
  resolveCurrentVisitDay,
  localCalendarDateISO,
  SESSION_COOLDOWN_MS,
} from "@/lib/engine";
import { api, type LeaderboardPlayer } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { STAGE_DIMS } from "@/components/TreeSVG";
import AppleTreeStage1Art from "@/components/AppleTreeStage1Art";
import RostokTreeIcon from "@/components/RostokTreeIcon";
import FallingGameWater, { GameType } from "@/components/FallingGameWater";
import ClickGameSun from "@/components/ClickGameSun";
import FertilizerMatchGame from "@/components/FertilizerMatchGame";
import FertilizerIcon, { WarehouseGearIcon } from "@/components/FertilizerIcon";
import AchievementsModal, { ACHIEVEMENTS } from "@/components/AchievementsModal";
import { isAchievementClaimable } from "@/lib/achievements";
import { Apple, Droplets, Sun, Play, CheckCircle2, Shovel, Lock, X, TreePine, Pencil, Check, Settings, ScrollText, Star, Gift, Clock, Zap, ChevronDown, ChevronLeft, ChevronRight, Trophy, Layers3, Medal } from "lucide-react";
import LevelWidget from "@/components/LevelWidget";
import LevelUpAnimation from "@/components/LevelUpAnimation";
import { getLevelProgress } from "@/lib/levels";
import GameAreaBg from "@/components/GameAreaBg";
import FieldIsoTileLayer from "@/components/FieldIsoTileLayer";
import FieldPathLayer from "@/components/FieldPathLayer";
import FieldLanterns from "@/components/FieldLanterns";
import FieldGroveTrees from "@/components/FieldGroveTrees";
import FieldLogs from "@/components/FieldLogs";
import FieldStumps from "@/components/FieldStumps";
import FieldRocks from "@/components/FieldRocks";
import FieldStubLots from "@/components/FieldStubLots";
import IsoGridOverlay from "@/components/IsoGridOverlay";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import AppleBasket from "@/components/AppleBasket";
import FarmStagesHelpModal from "@/components/v2/FarmStagesHelpModal";
import Factory from "@/components/Factory";
import Dvorishche from "@/components/Dvorishche";
import Mountain from "@/components/Mountain";
import Pier from "@/components/Pier";
import MountainDebugOverlay from "@/components/MountainDebugOverlay";
import {
  resolveTreeStageSwapDelayMs,
  TREE_STAGE_CROSSFADE_S,
} from "@/lib/treeStageTransition";
import { growthAboveHostBottomPx } from "@/lib/growthAboveCanopy";
import UndergroundSoilArt from "@/components/v2/UndergroundSoilArt";
import SettingsWidget from "@/components/SettingsWidget";
import EconomyV2MockLayer from "@/components/v2/EconomyV2MockLayer";
import RootEnergyLayer from "@/components/v2/RootEnergyLayer";
import EconomyV3RootSystem from "@/components/v2/EconomyV3RootSystem";
import DvorishcheExcessColumn, {
  dvorishcheColumnLiveSeconds,
  dvorishcheColumnRemainingSeconds,
} from "@/components/v2/DvorishcheExcessColumn";
import CapitalChestUnderRoots from "@/components/v2/CapitalChestUnderRoots";
import SkyEconomyCloud from "@/components/v2/SkyEconomyCloud";
import V3RootWaitTimer from "@/components/v2/V3RootWaitTimer";
import FlaskIncomeHelpModal from "@/components/v2/FlaskIncomeHelpModal";
import VaultCapitalHelpModal from "@/components/v2/VaultCapitalHelpModal";
import {
  resolveFlaskIncomeHelpTone,
  type FlaskIncomeHelpTone,
} from "@/lib/flaskIncomeHelp";
import { computeAverageIncomePercent } from "@/lib/incomeHistoryAvgPercent";
import { formatIncomeHistoryDate } from "@/lib/incomeHistoryDate";
import TreeRewardToken from "@/components/v2/TreeRewardToken";
import { TREE_REWARD_AUTO_COLLECT_MS } from "@/lib/appleCollectDrag";
import { INCOME_CHEST_FLOAT_MS } from "@/lib/incomeChestFeedback";
import {
  applyEconomyV2EnergyToState,
  applyEconomyV2RootsDebugToState,
  applyEconomyV2ExcessDebugToState,
  normalizeV2Excess,
} from "@/components/v2/EconomyV2EnergyDebugControls";
import {
  bumpEconomyV2ExcessDebugMutationSeq,
  notifyEconomyV2DebugSnapshot,
  readEconomyV2ExcessDebugMutationSeq,
  registerEconomyV2DebugBridge,
} from "@/lib/economyV2DebugBridge";
import {
  CareActionsRow,
  shouldShowMetelkaCard,
} from "@/components/v2/MetelkaActionCard";
import ExcessCleaningTimer from "@/components/v2/ExcessCleaningTimer";
import ExcessCleaningWebLayer from "@/components/v2/ExcessCleaningWebLayer";
import MetelkaRewardFloatHost from "@/components/v2/MetelkaRewardFloatHost";
import MetelkaRewardCoin from "@/components/v2/MetelkaRewardCoin";
import {
  asPositiveRewardAmount,
  EXCESS_REWARD_FLOAT_MS,
  type ExcessRewardFloat,
} from "@/lib/excessCleaningRewardFloat";
import {
  applyMetelkaClaimToGameState,
  hasMetelkaXpAnimationShown,
  isMetelkaPendingClaimable,
  isMetelkaPendingRewardActive,
  markMetelkaShovelConfirmed,
  markMetelkaXpAnimationShown,
  metelkaClaimErrorMessage,
  metelkaPendingClaimToken,
  normalizeMetelkaPendingReward,
  shouldRenderMetelkaAsShovel,
  shouldShowMetelkaFinishXpAnimation,
  unmarkMetelkaXpAnimationShown,
  METELKA_COIN_AUTO_CLAIM_MS,
} from "@/lib/metelkaPendingRewardUi";
import {
  excessSessionFinishKey,
  isExcessCleaningMode,
  shouldForceExcessFinish,
  shouldRequestExcessFinish,
} from "@/lib/excessCleaningCountdown";
import { createExcessFinishGuard } from "@/lib/excessFinishGuard";
import { deriveExcessLiveFields } from "@/lib/excessEconomyDerive";
import { isExcessResultAvailable } from "@/lib/excessResultUi";
import {
  DEBUG_WATER_V2_PRESET_SEC,
  ENABLE_ECONOMY_V2_CARE,
  ENABLE_ECONOMY_V2_ROOT_COLLECTION,
  SHOW_ECONOMY_V2_MOCKS,
  SHOW_ECONOMY_V3_ROOTS_PREVIEW,
} from "@/lib/featureFlags";
import { normalizeV2Roots, emptyV2RootsState } from "@/lib/v2Roots";
import {
  V3_ACTIVITY_ACCENT_COLORS,
  v3ActivityChromeVars,
} from "@/lib/v3ActivityColors";
import {
  applyEconomyV3FromServerGame,
  applyEconomyV3RootsToState,
  economyV3DebugReadout,
  isV3CareCycleHoldingExcess,
  isV3CapitalBackedExcessReady,
  isV3KindSharedPoolFull,
  normalizeEconomyV3RootsSnapshot,
  shouldGreyV3ExcessFlask,
} from "@/lib/v3Roots";
import {
  isV3ActivityButtonVisuallyLocked,
  mayStartLegacyCareFromActivityCard,
  resolveV3ActivityCard,
  shouldThemeV3ActivityButton,
  shouldUseV3ActivityCardUi,
  v3ActivityReserveFillPercent,
} from "@/lib/v3ActivityCards";
import {
  CARE_SHOVEL_AUTO_PRESS_MS,
  canStartV3CareActivity,
  formatV3CareError,
  isV3CareSessionBlocking,
  isV3CareStateConflict,
  coerceMinigameSkillScore,
  minigameScoreToV3Skill,
  resolveV3ProductionActivityXp,
  resolveV3CareCycleRecovery,
  resolveV3CareRecovery,
  resolveV3CareStartPresetSeconds,
  resolveV3CareShovelAction,
  ROOTS_COLLECTION_INCOMPLETE_HINT,
  sessionScoresFromV3Claim,
  sessionScoresFromV3RewardPreview,
  applesFromV3CareScores,
  resolveCareAppleSpriteCount,
  pickV3CareCycleForGrowth,
  resolveV3CareGrowthMmDelta,
  shouldAcknowledgeV3CareCycle,
  shouldAutoAckV3CareActivity,
  shouldRenderV3ActivityAsShovel,
  shouldRenderV3SunAsShovel,
  shouldShowV3CareShovel,
  shouldShowV3RewardPreview,
} from "@/lib/v3CareClient";
import {
  canEnterDvorishche,
  canEnterWarehouse,
  canEnterFactory,
  canPressDvorishcheMetelka,
  canTransferDvorishcheExcess,
  v3VisibleActivityKinds,
  v3VisibleRootKinds,
  v3SkyChromeAccent,
  v3ActivityButtonLabel,
  skyObjectStageLabel,
  farmStagesHelpInitialTab,
  shouldShowWarehousePageFill,
  canEnterVault,
  type FieldMode,
} from "@/lib/fieldMode";
import { useFieldCamera } from "@/lib/useFieldCamera";
import {
  fieldIsoCssVars,
  fieldIsoHostAttrs,
} from "@/lib/fieldIsoObjects";
import FarmCapitalBoard from "@/components/v2/FarmCapitalBoard";
import WarehouseBoard from "@/components/v2/WarehouseBoard";
import {
  applyWarehouseToState,
  displayGearProgressPercent,
  formatWarehouseGearAwardLabel,
  inferWarehouseGearAward,
  parseWarehouseGearAward,
  parseWarehousePublic,
  warehouseCapacityAwarded,
  warehouseRewardTokenOffset,
  WAREHOUSE_CAPACITY_GAIN_MS,
  WAREHOUSE_GEAR_GAIN_MS,
} from "@/lib/warehouse";
import {
  applyFactoryToState,
  displayJuiceProgressPercent,
  formatFactoryJuiceAwardLabel,
  parseFactoryPublic,
} from "@/lib/juiceProduction";
import FieldObjectCapital from "@/components/v2/FieldObjectCapital";
import {
  applyObjectIncomeToFarmCapital,
  applyVaultIncomeToFarmCapital,
  farmCapitalForFieldMode,
  farmCapitalFromBalances,
  farmActivityIncomeObjectForFieldMode,
  farmCapitalSnapshotKey,
} from "@/lib/farmCapital";
import {
  clampDvorishcheMetelkaReserve,
  loadDvorishcheYardUi,
  persistDvorishcheYardUi,
} from "@/lib/dvorishcheYardUi";
import {
  loadSkyHudClosed,
  persistSkyHudClosed,
} from "@/lib/skyHudClosed";
import { pulseMetelkaReceive } from "@/lib/v3TransferFlight";
import {
  shouldFreezeV3FlaskClock,
  V3_ROOT_WAIT_HANDOFF_PROTECT_MS,
} from "@/lib/v3RootWaitTimer";
import {
  displayAppleProgressPercent,
  reconcilePolledAppleProgress,
  resolveClaimAppleProgress,
  resolvePersistedTreeStage,
  treeStageToVisualIndex,
} from "@/lib/appleProduction";
import { persistAppleProgress } from "@/lib/appleProgressStorage";
import {
  careBlockedByMetelka,
  v3CareBlocksMetelka,
} from "@/lib/v3MetelkaUi";
import { resetMetelkaFinancialLive, freezeMetelkaFinancialLive, adoptMetelkaFinancialLiveMs, readMetelkaFinancialLiveMs } from "@/lib/metelkaFinancialLive";
import {
  isEconomyV3GameCycleEnabled,
  isV3CareUiBusy,
  mayUseLegacyCareSessionFlow,
} from "@/lib/v3GameCycle";
import {
  shouldRefreshV3ExcessAfterTransfer,
  shouldRefreshV3RootsFromClock,
} from "@/lib/v3RootsRefresh";
import V3ActivityReserveFill from "@/components/v2/V3ActivityReserveFill";
import type { EconomyV3RootKind } from "@/lib/api";
import {
  buildWaterPreset,
  buildWaterV1LegacyPreset,
  computeLiveAllocation,
  WATER_PRESETS,
  type ActivityEnergyAllocation,
  type CareActivity,
} from "@/lib/gamePresets";
import {
  applyV2CareActivityToState,
  applyV2CareFinishToState,
  applyV2CareSnapshotToState,
  applyV2CareStartToState,
  canStartV2Care,
  careErrorMessage,
  durationFromServerAllocation,
  emptyV2CareState,
  floorV2EnergySeconds,
  normalizeV2Care,
  v2CareActionsLeft,
  V2_CARE_MIN_START_SECONDS,
} from "@/lib/economyV2CareClient";
import {
  careCycleBlocksMetelka,
  allActivitiesDone,
  careRewardIncomeCoinSlots,
  shouldExitPostCareUi,
  shouldMountCareReadyRow,
  shouldRestoreCareShovelOnRecovery,
} from "@/lib/careSessionActionsUi";
import {
  CARE_FILL_ANIMATION_MS,
  CARE_RESULT_HOLD_MS,
  CARE_TO_SHOVEL_MS,
  displayFillsForCompletedReveal,
  prefersReducedMotion,
  reduceCareActionsPhase,
  shouldStartCareTransition,
  carePhaseIsConverging,
  carePhaseKeepsSessionBranch,
  carePhaseShowsShovel,
  initialCareActionsPhase,
  type CareActionsPhase,
  type CarePhaseEvent,
} from "@/lib/careActionsPhase";
import {
  CARE_DIVERGE_MS,
  careConvergeSlotForIndex,
  careShovelConvergeAnimate,
  careShovelConvergeInitial,
  careShovelConvergeTransition,
  careTrioConvergeAnimate,
  careTrioConvergeTransition,
  careTrioDivergeInitial,
  careTrioDivergeTransition,
} from "@/lib/careConvergeMotion";
import {
  activityFillPercentFromV3Skill,
  activityResultFillPercent,
  careShovelFillPercent,
  resolveActivitySkillFillPercent,
  resolveCareShovelFillPercent,
  isCareActivityCubeDone,
  mergeActivityFillPercent,
  scheduleFillHeightReveal,
  zeroDisplayFills,
  type CareActivityFillKey,
  type CareDisplayFillMap,
} from "@/lib/careActivityResultFill";
import {
  TUTORIAL_ACTIVITY_DURATION_SEC,
  TUTORIAL_CARE_GHOST_DELAY_MS,
  resolveV3CareMinigameDurationSec,
  tutorialGrantTargetSeconds,
  TUTORIAL_REWARD_TO_FINISH_MS,
  areAllV3CareActivitiesCompleted,
  areV3TutorialRootsEnergyReady,
  getV3CareActivitiesCompleted,
  isV3TutorialActivitiesInteractionLocked,
  isV3TutorialLiveCareStep,
  isV3TutorialPreEnergyStep,
  isV3TutorialRootEnergyReady,
  isV3TutorialRootStep,
  mergeStagedTutorialPrepare,
  mergeTutorialRootsPreserveFill,
  nextV3TutorialFillKind,
  nextV3TutorialStepFromCompletedActivities,
  nextV3TutorialStepAfterRootTransfer,
  resolveV3TutorialStepFromServer,
  shouldApplyResolvedV3TutorialStep,
  TUTORIAL_V3_FILL_MS,
  TUTORIAL_V3_ROOT_POP_MS,
  TUTORIAL_V3_WAIT_MS,
  TUTORIAL_V3_WAIT_SECONDS,
  tutorialWaitMsForCapital,
  tutorialWaitSecondsForCapital,
  clearV3CareUiAfterTutorial,
  resolveTutorialGenerationAnchorAt,
  shouldClearStaleV3CareUiAfterTutorial,
  tutorialStepAfterWelcome,
  TUTORIAL_PLAN_ICON_COLORS,
  V3_TUTORIAL_CARE_OVERLAY,
  V3_TUTORIAL_REWARD_OVERLAY,
  type CapitalTransferTutorialPhase,
  type TutorialStep,
  type TutorialV3TimerKind,
  tutorialHighlightRoot,
  tutorialRecommendedV3Activity,
  v3TutorialOverlayConfig,
  v3TutorialOverlayPresenceKey,
  withTutorialRootSeconds,
} from "@/lib/tutorialFlow";
import {
  TUTORIAL_CARD_ANIMATE,
  TUTORIAL_CARD_EXIT,
  TUTORIAL_CARD_INITIAL,
  TUTORIAL_CARD_TRANSITION,
  TUTORIAL_OVERLAY_ANIMATE,
  TUTORIAL_OVERLAY_EXIT,
  TUTORIAL_OVERLAY_INITIAL,
  TUTORIAL_OVERLAY_TRANSITION,
} from "@/lib/tutorialOverlayMotion";
import VaultWidget, { VaultSafeIcon } from "@/components/VaultWidget";
import {
  armTutorialWaitClock,
  clearTutorialFastFillUsed,
  clearTutorialWaitClock,
  loadTutorialFastFillUsed,
  loadTutorialWaitClock,
  persistTutorialFastFillUsed,
  persistTutorialWaitClock,
} from "@/lib/tutorialWaitClock";
import {
  computeTutorialCompensation,
  reconcileMoneyAgainstTutorialRubleFloor,
  reconcileTutorialHandoffBalances,
} from "@/lib/tutorialCompensation";
import {
  clearTutorialCompensationClock,
  loadTutorialCompensationClock,
  markTutorialCompensationEnded,
  markTutorialCompensationStarted,
} from "@/lib/tutorialCompensationClock";
import V3TutorialFillTimer from "@/components/v2/V3TutorialFillTimer";

import { APP_GIT_SHA, APP_VERSION } from "@/lib/engine";
import {
  UNDERGROUND_ROOTS_WIPE_TRANSITION,
  undergroundRootsWipeAnimate,
  SKY_HUD_CLOSE_TRANSITION,
  skyHudCloseAnimate,
} from "@/lib/undergroundRootsWipe";
import {
  SPROUT_PLANT_RISE_HIDDEN,
  SPROUT_PLANT_RISE_MS,
  SPROUT_PLANT_RISE_TRANSITION,
  sproutPlantHintStartMs,
  sproutPlantRiseAnimate,
  sproutPlantRootsStartMs,
} from "@/lib/sproutPlantRise";

interface Props {
  state: UserState;
  onStateChange: (s: UserState) => void;
  notif?: boolean;
  onClearNotif?: () => void;
  onResetAccount?: () => void;
}

interface Floater {
  id: number;
  x: number;
  y: number;
  label: string;
  big?: boolean;
  gold?: boolean;
}

const APPLE_POSITIONS: [number, number][][] = [
  [[32, 40], [63, 44], [46, 47], [46, 16]],
  [[20, 52], [75, 52], [44, 57], [45, 22]],
  [[16, 50], [77, 50], [43, 55], [45, 20]],
  [[14, 50], [80, 50], [42, 54], [44, 20]],
  [[12, 48], [81, 48], [41, 52], [43, 18]],
];
const APPLE_SIZES = [3, 3, 4, 4, 4];
/** Collectible Care tokens — smaller than the 9px pass, still above décor 3px. */
const CARE_REWARD_TOKEN_RADIUS = 6;

/** v1 / debug-only water preset (ignored for Economy v2 even allocation). */
function resolveWaterPresetV1(bonusSeconds: number) {
  if (DEBUG_WATER_V2_PRESET_SEC != null) {
    const v2Preset = WATER_PRESETS.find((p) => p.durationSec === DEBUG_WATER_V2_PRESET_SEC);
    if (v2Preset) return v2Preset;
  }
  return buildWaterV1LegacyPreset(bonusSeconds);
}

function SessionActionsPortal({
  target,
  passthrough,
  children,
}: {
  target: HTMLElement | null;
  passthrough: boolean;
  children: ReactNode;
}) {
  if (passthrough) return <>{children}</>;
  if (!target) return null;
  return createPortal(children, target);
}

export default function GamePage({ state, onStateChange, notif, onClearNotif, onResetAccount }: Props) {
  const { user, logout, updateNickname } = useAuth();
  const [now, setNow] = useState(Date.now());
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [activeMinigame, setActiveMinigame] = useState<GameType | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [waterResultPct, setWaterResultPct] = useState<number | null>(null);
  const [lightResultPct, setLightResultPct] = useState<number | null>(null);
  const [fertilizerResultPct, setFertilizerResultPct] = useState<number | null>(null);
  /** Painted fill heights — must go 0% → target% on an existing DOM node for CSS transition. */
  const [displayFillHeights, setDisplayFillHeights] = useState<CareDisplayFillMap>(() =>
    zeroDisplayFills(),
  );
  /** Last minigame finished this cycle — its cube must animate before «Уход». */
  const lastCompletedActivityRef = useRef<CareActivityFillKey>("fertilizer");
  /** Gate: third/last result shown on its cube (transitionend or fallback). */
  const [allResultsPresented, setAllResultsPresented] = useState(false);
  const fillPresentedFallbackRef = useRef<number | null>(null);
  const hasPendingInit = (state.game.pendingBaseReward ?? 0) > 0 || (state.game.pendingBonusReward ?? 0) > 0;
  /** Boot gate: v3 owns Care when enabled — never read v2Care / sessionInProgress. */
  const useV3Init = isEconomyV3GameCycleEnabled(state.game.v3Roots);
  const midCareInit = useV3Init
    ? isV3CareUiBusy(state.game.v3Roots)
    : ENABLE_ECONOMY_V2_CARE
      ? !!(state.game.v2Care?.inProgress && !state.game.v2Care?.allCompleted)
      : !!state.game.sessionInProgress;
  const v3AllCompletedInit =
    useV3Init &&
    (shouldShowV3CareShovel(state.game.v3Roots) ||
      shouldShowV3RewardPreview(state.game.v3Roots) ||
      shouldAcknowledgeV3CareCycle(state.game.v3Roots));
  const [carePhase, setCarePhase] = useState<CareActionsPhase>(() =>
    initialCareActionsPhase({
      hasUnclaimedPending: hasPendingInit,
      midCare: midCareInit,
      allCompleted: useV3Init
        ? v3AllCompletedInit
        : !!state.game.v2Care?.allCompleted,
    }),
  );
  /** F5 / boot: fills already final — skip waiting for 0.9s fill replay. */
  const skipCareFillAnimationRef = useRef(
    hasPendingInit ||
      (useV3Init
        ? v3AllCompletedInit
        : !!state.game.v2Care?.allCompleted),
  );
  const fillRevealCancelRef = useRef<(() => void) | null>(null);
  const showCompletionStage = carePhaseKeepsSessionBranch(carePhase);
  const showCareButton = carePhaseShowsShovel(carePhase);
  const merging = carePhaseIsConverging(carePhase);
  /** «Уход» smoothly splits back into inactive activity cubes. */
  const [careDiverging, setCareDiverging] = useState(false);
  const careDivergeTimerRef = useRef<number | null>(null);
  /**
   * Tutorial: after «Уход» diverge, keep cubes spent/muted until tutorial ends.
   * Prevents a flash of “active” activities when reward chrome resets.
   */
  const [tutorialActivitiesExhausted, setTutorialActivitiesExhausted] =
    useState(false);
  const [showRewards, setShowRewards] = useState(hasPendingInit && !midCareInit);
  const [fadeActivities, setFadeActivities] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false); // collapsed by default
  const [historyNotif, setHistoryNotif] = useState(notif ?? false);
  const [editingNick, setEditingNick] = useState(false);
  const [nickVal, setNickVal] = useState(user?.nickname ?? user?.username ?? "");
  const [nickErr, setNickErr] = useState("");
  const [nickBusy, setNickBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const autoClaimedOnLoadRef = useRef(false);
  const [levelUpData, setLevelUpData] = useState<{ level: number } | null>(null);
  const [xpGainAmount, setXpGainAmount] = useState<number | null>(null);
  const [showXpPopup, setShowXpPopup] = useState(false);
  /** Topbar XP flash amount when sessionScores is absent (Metelka finish). */
  const [xpFlashAmount, setXpFlashAmount] = useState<number | null>(null);
  const [showMmPopup, setShowMmPopup] = useState(false);
  /** +N мм accrual label (left of tree) — kept even if sessionScores is cleared. */
  const [mmPopupAmount, setMmPopupAmount] = useState(0);
  const [metelkaClaimBusy, setMetelkaClaimBusy] = useState(false);
  const [metelkaClaimError, setMetelkaClaimError] = useState<string | null>(null);
  const metelkaXpAnimTokenRef = useRef<string | null>(null);
  const [careClicked, setCareClicked] = useState(false);
  const [showActivityGhost, setShowActivityGhost] = useState(false);
  /** Compact error / status for v3 Care activity lifecycle (preview). */
  const [v3CareBusy, setV3CareBusy] = useState(false);
  /** Finish failed — allow retry without re-running the minigame. */
  const [v3PendingFinish, setV3PendingFinish] = useState<{
    activity: EconomyV3RootKind;
    skill: number;
    score: number;
    count: number;
  } | null>(null);
  /** Ack after result fill; blocks starting next activity until success. */
  const [v3PendingAck, setV3PendingAck] = useState<EconomyV3RootKind | null>(
    null,
  );
  const v3AckInFlightRef = useRef(false);
  const v3RecoveredSessionRef = useRef<string | null>(null);
  const v3FinishCycleInFlightRef = useRef(false);
  const v3ClaimCycleInFlightRef = useRef(false);
  const v3AckCycleInFlightRef = useRef(false);
  const v3CycleRecoveredRef = useRef<string | null>(null);
  /** Live trio→«Уход» converge in progress — F5 recovery must not steal with restore_shovel. */
  const v3LiveConvergeRef = useRef(false);
  const productionPayoutRef = useRef<{
    xp: number;
    base: number;
    bonus: number;
    playerXp: number;
    playerLevel: number;
    gearAward: number;
  } | null>(null);
  const [showGrowthAnim, setShowGrowthAnim] = useState(false);
  /** True during +мм beat — defers stage graphic swap. */
  const showGrowthAnimRef = useRef(false);
  showGrowthAnimRef.current = showGrowthAnim;
  const [showApples, setShowApples] = useState(false);
  /** Fertilizer income sits on the warehouse; Care / water stay on the tree. */
  const [rewardCoinHost, setRewardCoinHost] = useState<"tree" | "warehouse">(
    "tree",
  );
  const [appleCount, setAppleCount] = useState(1);
  const [collectedAppleIndices, setCollectedAppleIndices] = useState<number[]>([]);
  const [flyingAppleIndices, setFlyingAppleIndices] = useState<number[]>([]);
  /** Care / Metelka reward click: pulse basket / chest lock while the token flies. */
  const [appleDropTargetActive, setAppleDropTargetActive] = useState(false);
  const [coinDropTargetActive, setCoinDropTargetActive] = useState(false);
  /** Vault wallet drag only — must not flip the capital face to a span on coin click. */
  const [vaultCapitalDragging, setVaultCapitalDragging] = useState(false);
  const [collectingMetelkaCoin, setCollectingMetelkaCoin] = useState(false);
  const [rewardCollecting, setRewardCollecting] = useState(false);
  const applePulseClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const coinPulseClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rewardCollectingClearRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  /**
   * Red apples already added to the basket this Care reward wave.
   * Prevents double-count when manual click credits + claimApplesAndIncome.
   */
  const applesCreditedThisWaveRef = useRef(0);
  /** True while tree apple/coin overlay is up — poll must not jump basket early. */
  const rewardAppleWaveActiveRef = useRef(false);
  /** Last overlay token is a coin only when this Care wave paid ₽. */
  const rewardWaveHasIncomeCoinRef = useRef(false);
  const [showApplePopup, setShowApplePopup] = useState(false);
  const [applePopupCount, setApplePopupCount] = useState(1);
  const [showIncomePopup, setShowIncomePopup] = useState(false);
  /** Remount key so +₽ flash always replays. */
  const [incomePopupKey, setIncomePopupKey] = useState(0);
  /** Anchor inside `.game-area` (wipe-layer clip must not hide the flash). */
  const [incomePopupAnchor, setIncomePopupAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  /** Care = gold; Metelka / excess claim = stone grey. */
  const [incomePopupTone, setIncomePopupTone] = useState<"gold" | "stone">(
    "gold",
  );
  const [fieldMode, setFieldMode] = useState<FieldMode>(
    () => loadDvorishcheYardUi().fieldMode,
  );
  /** Seconds collected onto Metelka — restored after F5 so energy stays on the button. */
  const [metelkaReserveSeconds, setMetelkaReserveSeconds] = useState(
    () => loadDvorishcheYardUi().reserveSeconds,
  );
  /** Visual fill/label — lags until the `+X с` flight lands (same as Care cards). */
  const [metelkaDisplaySeconds, setMetelkaDisplaySeconds] = useState(
    () => loadDvorishcheYardUi().reserveSeconds,
  );
  const [excessTransferring, setExcessTransferring] = useState(false);
  const [excessTransferHoldSeconds, setExcessTransferHoldSeconds] = useState(0);
  const metelkaReserveSecondsRef = useRef(0);
  metelkaReserveSecondsRef.current = metelkaReserveSeconds;
  const excessSessionActiveRef = useRef(false);
  const [lastIncomeAmount, setLastIncomeAmount] = useState(0);
  const capitalChestHostRef = useRef<HTMLDivElement | null>(null);
  const capitalFlaskHostRef = useRef<HTMLDivElement | null>(null);
  const [skyActionsSlotEl, setSkyActionsSlotEl] = useState<HTMLDivElement | null>(
    null,
  );
  const incomePopupHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const incomeUiHoldClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Keep muted activity cubes mounted for the whole +₽ flash (+ short tail).
   * Prevents post-care exit from flashing active buttons mid-income.
   */
  const [incomeUiHold, setIncomeUiHold] = useState(false);
  /** Forces capital badge bump when coin credits (tutorial + live). */
  const [capitalBumpToken, setCapitalBumpToken] = useState(0);
  const [totalApples, setTotalApples] = useState(state.game.totalApples ?? 0);
  const [tutorialDone, setTutorialDone] = useState(state.game.tutorialDone ?? true);
  /** Sync for async achievement checks (setState is not visible yet inside dismiss). */
  const tutorialDoneRef = useRef(tutorialDone);
  tutorialDoneRef.current = tutorialDone;
  const [tutorialStep, setTutorialStep] = useState<TutorialStep>(
    (state.game.tutorialDone ?? true) ? null : "welcome"
  );
  /** capital-transfer: explain red flask first, then vault-drag card. */
  const [capitalTransferPhase, setCapitalTransferPhase] =
    useState<CapitalTransferTutorialPhase>("energy-explain");
  const [activeAnim, setActiveAnim] = useState<GameType | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animParticlesRef = useRef<number[]>([]);
  const [showTreeInfo, setShowTreeInfo] = useState(false);
  const [showFlaskIncomeHelp, setShowFlaskIncomeHelp] = useState(false);
  const [flaskIncomeHelpTab, setFlaskIncomeHelpTab] =
    useState<FlaskIncomeHelpTone>("gold");
  const [showVaultCapitalHelp, setShowVaultCapitalHelp] = useState(false);
  /** Tutorial plant wipe: mask underground HUD (clip wipe bottom → top). */
  const [undergroundRootsMasked, setUndergroundRootsMasked] = useState(false);
  /** User X: close the sky cloud + activity row (wrap roots stay). F5 keeps it closed. */
  const [skyHudClosed, setSkyHudClosed] = useState(() => loadSkyHudClosed());
  /** Warehouse: second cloud (stock) stays hidden until the left arrow. */
  const [warehouseStockOpen, setWarehouseStockOpen] = useState(false);
  const [warehouseCapacityGain, setWarehouseCapacityGain] = useState(0);
  const [showWarehouseGearToken, setShowWarehouseGearToken] = useState(false);
  /** Keep roof left/right offsets after the other token is collected. */
  const [warehouseRewardPaired, setWarehouseRewardPaired] = useState(false);
  const [warehouseGearAward, setWarehouseGearAward] = useState(0);
  const [warehouseGearGainPopup, setWarehouseGearGainPopup] = useState(0);
  const warehouseGearCollectedRef = useRef(false);
  const warehouseGearAwardRef = useRef(0);
  const warehouseGearGainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const warehouseCapacityGainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  useEffect(() => {
    persistSkyHudClosed(skyHudClosed);
  }, [skyHudClosed]);
  useEffect(() => {
    return () => {
      if (warehouseCapacityGainTimerRef.current) {
        clearTimeout(warehouseCapacityGainTimerRef.current);
      }
    };
  }, []);
  function clearWarehouseCapacityGain() {
    if (warehouseCapacityGainTimerRef.current) {
      clearTimeout(warehouseCapacityGainTimerRef.current);
      warehouseCapacityGainTimerRef.current = null;
    }
    setWarehouseCapacityGain(0);
  }
  function flashWarehouseCapacityGain(delta: number) {
    const gained = Math.max(0, Math.floor(Number(delta) || 0));
    if (!(gained > 0)) return;
    setWarehouseCapacityGain(gained);
    if (warehouseCapacityGainTimerRef.current) {
      clearTimeout(warehouseCapacityGainTimerRef.current);
    }
    warehouseCapacityGainTimerRef.current = setTimeout(() => {
      setWarehouseCapacityGain(0);
      warehouseCapacityGainTimerRef.current = null;
    }, WAREHOUSE_CAPACITY_GAIN_MS);
  }
  function enterFieldMode(mode: FieldMode) {
    setSkyHudClosed(false);
    setWarehouseStockOpen(false);
    clearWarehouseCapacityGain();
    setFieldMode(mode);
  }
  const [showDepositInfo, setShowDepositInfo] = useState(false);
  const [showXpHistory, setShowXpHistory] = useState(false);
  const [showTutorialComplete, setShowTutorialComplete] = useState(false);
  const [showTutorialCompletionCard, setShowTutorialCompletionCard] = useState(false);
  /** Tutorial reward beat: reveal mm / apple badges only when their counters appear. */
  const [tutorialShowGrowthBadge, setTutorialShowGrowthBadge] = useState(false);
  const [tutorialShowAppleBadge, setTutorialShowAppleBadge] = useState(false);
  /** Level badge during tutorial Care rewards (XP flash → growth → apples). */
  const [tutorialShowLevelBadge, setTutorialShowLevelBadge] = useState(false);
  const tutorialRewardCollectRef = useRef({ apple: false, coin: false });
  const tutorialRewardActiveRef = useRef(false);
  /** Demo counters kept until «Начать играть» reapplies them onto post-complete state. */
  const tutorialDemoRewardRef = useRef({ mm: 0, apples: 0, money: 0 });
  const [hasPendingAchievements, setHasPendingAchievements] = useState(false);
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showStreakWidget, setShowStreakWidget] = useState(() => {
    if (!(state.game.tutorialDone ?? true)) return false; // suppress during tutorial
    const todayStr = localCalendarDateISO();
    // Suppress on first day — only show starting from the second calendar day
    const accountStartStr = localCalendarDateISO(new Date(state.balances.startDate));
    if (accountStartStr === todayStr) return false;
    const seen = localStorage.getItem("streak_widget_date");
    const midCare = isEconomyV3GameCycleEnabled(state.game.v3Roots)
      ? isV3CareUiBusy(state.game.v3Roots)
      : ENABLE_ECONOMY_V2_CARE
        ? !!(state.game.v2Care?.inProgress && !state.game.v2Care?.allCompleted)
        : !!state.game.sessionInProgress;
    const noPending = (state.game.pendingBaseReward ?? 0) === 0 && (state.game.pendingBonusReward ?? 0) === 0;
    return seen !== todayStr && !midCare && noPending;
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardPlayer[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [lbTab, setLbTab] = useState<"days" | "xp">("days");

  function dismissStreakWidget() {
    const todayStr = localCalendarDateISO();
    localStorage.setItem("streak_widget_date", todayStr);
    setShowStreakWidget(false);
  }
  useEffect(() => {
    if (!showXpHistory) return;
    setLeaderboardLoading(true);
    api.getLeaderboard()
      .then(r => setLeaderboard(r.players))
      .catch(() => {})
      .finally(() => setLeaderboardLoading(false));
  }, [showXpHistory]);

  useEffect(() => {
    if (!showSettings) return;
    function handleClick(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showSettings]);

  async function saveNick() {
    if (nickBusy || !nickVal.trim()) return;
    setNickBusy(true); setNickErr("");
    try {
      await updateNickname(nickVal.trim());
      setEditingNick(false);
    } catch (e: any) { setNickErr(e.message ?? "Ошибка"); }
    finally { setNickBusy(false); }
  }

  const [sessionScores, setSessionScores] = useState<{
    water: number;
    sun: number;
    fert: number;
    xp: number;
    base: number;
    bonus: number;
    mm: number;
    apples?: number;
  } | null>(null);
  const [historyHighlight, setHistoryHighlight] = useState(false);

  const floaterRef = useRef(0);
  const stateRef = useRef(state);
  /** Bumped on every energy write so in-flight spend cannot overwrite a newer fill/reset. */
  const energyMutationIdRef = useRef(0);
  /**
   * Seconds to spend when the open minigame finishes (mock / debug path only).
   * Captured at minigame open from live allocation — not from a session-long snapshot.
   */
  const pendingSpendRef = useRef<Partial<Record<CareActivity, number>>>({});
  /** Prevents duplicate finishV2Care calls for the same cycle. */
  const v2CareFinishInFlightRef = useRef(false);
  const v2CareFinishedCycleRef = useRef<string | null>(null);
  const v2CareRecoveryDoneRef = useRef(false);
  const [careSyncError, setCareSyncError] = useState<string | null>(null);
  const [pendingActivitySync, setPendingActivitySync] = useState<CareActivity | null>(null);
  const appleAutoCollectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Auto-press Care shovel («Уход») after CARE_SHOVEL_AUTO_PRESS_MS if untouched. */
  const careShovelAutoPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressCareShovelRef = useRef<() => void>(() => {});
  /** Re-render after Metelka «Уход» so XP / coin can appear. */
  const [, setMetelkaShovelNonce] = useState(0);
  /** Auto-claim Metelka coin after METELKA_COIN_AUTO_CLAIM_MS if untouched. */
  const metelkaCoinAutoClaimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const claimMetelkaCoinRef = useRef<() => void>(() => {});
  const collectedAppleIndicesRef = useRef<number[]>([]);
  const appleCountRef = useRef(1);
  useEffect(() => { stateRef.current = state; }, [state]);

  /** Keep stateRef in sync immediately so overlapping async writes cannot clobber each other. */
  function commitState(next: UserState) {
    stateRef.current = next;
    onStateChange(next);
    notifyEconomyV2DebugSnapshot();
  }

  // Care-UI flags for debug energy apply (exit post-care) — refs so bridge registers once.
  const debugCareUiRef = useRef({
    tutorialDone,
    showActivityGhost,
    showCareButton,
    showCompletionStage,
  });
  debugCareUiRef.current = {
    tutorialDone,
    showActivityGhost,
    showCareButton,
    showCompletionStage,
  };

  // Right local debug panel (src/local) — register once; snapshot via stateRef.
  useEffect(() => {
    registerEconomyV2DebugBridge({
      getSnapshot: () => {
        const g = stateRef.current.game;
        const farm = farmCapitalFromBalances(stateRef.current.balances);
        const v3 = economyV3DebugReadout(g.v3Roots, g.v2Excess, farm);
        const live = deriveExcessLiveFields(g.v2Excess?.excessSeconds);
        const sessionActive = g.v2Excess?.session?.active === true;
        const sessionPresetRaw = g.v2Excess?.session?.presetSeconds;
        const sessionPresetSeconds =
          sessionActive &&
          sessionPresetRaw != null &&
          Number.isFinite(Number(sessionPresetRaw))
            ? Math.round(Number(sessionPresetRaw))
            : null;
        // Financial live clock must NOT use generation.anchorAt — transfers reset
        // that wait-clock and would roll "Финансовое время" back (e.g. to 5 сек).
        const energyAtMax = isV3CapitalBackedExcessReady(g.v3Roots, farmCapitalFromBalances(stateRef.current.balances));
        const mintingFinancial =
          tutorialDoneRef.current === true &&
          (g.v3Roots?.excessGate?.generatingExcess === true ||
            energyAtMax ||
            isV3CareCycleHoldingExcess(g.v3Roots, true));
        const excessFields = {
          excessSeconds: live.excessSeconds,
          excessPresetSeconds: live.excessPresetSeconds,
          excessElapsedMs: Math.max(
            0,
            Number(g.v2Excess?.excessElapsedMs) || 0,
          ),
          excessFinancialMinting: mintingFinancial,
          excessFinancialAnchorAt: null,
          capital: Math.max(0, Number(stateRef.current.balances?.balance) || 0),
          sessionActive,
          sessionPresetSeconds,
        };
        // v3: do not expose energy bank / v2 roots counts to debug (UI already hides them).
        if (v3?.enabled === true) {
          return {
            energySeconds: 0,
            readyCount: 0,
            ...excessFields,
            v3,
          };
        }
        return {
          energySeconds: Number(g.v2EnergySeconds) || 0,
          readyCount:
            typeof g.v2Roots?.readyCount === "number" &&
            Number.isFinite(g.v2Roots.readyCount)
              ? Math.max(0, Math.floor(g.v2Roots.readyCount))
              : 0,
          ...excessFields,
          v3,
        };
      },
      onEnergyApplied: (patch) => {
        energyMutationIdRef.current += 1;
        const energy = Math.max(0, Number(patch.v2EnergySeconds) || 0);
        const gNow = stateRef.current.game;
        // v3: never apply energy-bank / session / missedSessions patches (Care is v3-only).
        if (isEconomyV3GameCycleEnabled(gNow.v3Roots)) {
          return;
        }
        const next = applyEconomyV2EnergyToState(stateRef.current, patch);
        commitState(next);
        const ui = debugCareUiRef.current;
        const g = stateRef.current.game;
        const midCare = ENABLE_ECONOMY_V2_CARE
          ? normalizeV2Care(g.v2Care).inProgress &&
            !normalizeV2Care(g.v2Care).allCompleted
          : !!g.sessionInProgress;
        if (
          ui.tutorialDone &&
          !midCare &&
          energy >= 1 &&
          (ui.showActivityGhost || ui.showCareButton || ui.showCompletionStage)
        ) {
          exitPostCareUiForNextCycle();
        }
      },
      onRootsApplied: (patch) => {
        if (isEconomyV3GameCycleEnabled(stateRef.current.game.v3Roots)) return;
        commitState(applyEconomyV2RootsDebugToState(stateRef.current, patch));
      },
      onExcessApplied: (patch) => {
        // Invalidate in-flight syncRootsFromServer / getState that could restore
        // pre-debug excessElapsedMs after reset/add.
        bumpEconomyV2ExcessDebugMutationSeq();
        const prevSession = stateRef.current.game.v2Excess?.session;
        const prevKey = excessSessionFinishKey(prevSession);
        const next = applyEconomyV2ExcessDebugToState(stateRef.current, patch);
        const nextSession = next.game.v2Excess?.session;
        const nextKey = excessSessionFinishKey(nextSession);
        // Debug wipe / new T: drop finish for the old attempt so a late response
        // cannot reopen overlay or invent pending.
        if (prevKey != null && prevKey !== nextKey) {
          excessFinishGuardRef.current.invalidate(prevKey);
        }
        commitState(next);
        if (nextSession?.active !== true) {
          excessFinishGuardRef.current.reset();
          setMetelkaFinishError(null);
        }
      },
      onV3RootsApplied: (v3Roots) => {
        commitState(
          applyEconomyV3RootsToState(stateRef.current, v3Roots),
        );
        // Debug fill/reset clears Care journal — drop muted ghost cubes so the
        // activity row can light after root→reserve transfer.
        setTutorialActivitiesExhausted(false);
        setShowActivityGhost(false);
        setCareClicked(false);
        // Drop stale «Уход» chrome when the server cycle is gone; otherwise the
        // shovel stays visible but clicks are a no-op (action === "none").
        const cycleGone =
          !shouldShowV3CareShovel(v3Roots) &&
          !shouldShowV3RewardPreview(v3Roots) &&
          !shouldAcknowledgeV3CareCycle(v3Roots);
        if (cycleGone) {
          dispatchCarePhase({ type: "reset" });
          setWaterResultPct(null);
          setLightResultPct(null);
          setFertilizerResultPct(null);
          setDisplayFillHeights(zeroDisplayFills());
          setSessionScores(null);
          setCareSyncError(null);
        } else {
          hydrateCareResultFillsFromV3Cycle(v3Roots);
        }
      },
      onPlayerProgressApplied: (patch) => {
        const cur = stateRef.current;
        const prevLevel = cur.game.playerLevel ?? 1;
        const playerXP = Math.max(0, Math.floor(Number(patch.playerXP) || 0));
        const playerLevel = Math.max(
          1,
          Math.floor(Number(patch.playerLevel) || 1),
        );
        const xpDelta = playerXP - (cur.game.playerXP ?? 0);
        commitState({
          ...cur,
          game: {
            ...cur.game,
            playerXP,
            playerLevel,
          },
        });
        // Keep prevLevelRef in sync so the playerLevel effect does not double-fire.
        prevLevelRef.current = playerLevel;
        if (xpDelta > 0) setXpGainAmount(xpDelta);
        if (playerLevel > prevLevel) {
          setLevelUpData({ level: playerLevel });
        }
      },
    });
    return () => registerEconomyV2DebugBridge(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once; handlers use refs
  }, []);

  /**
   * Leave the post-care UI (ghost / care shovel / completion) so a new Care cycle can start.
   * Does NOT stop tree-growth visuals (timer / apples) — those are independent.
   * Resets client water/sun/fertilizer to match server after sessionComplete.
   * Never call during active Tutorial — finish shovel uses the same flags.
   */
  function dispatchCarePhase(event: CarePhaseEvent) {
    if (event.type === "reset") {
      v3LiveConvergeRef.current = false;
      skipCareFillAnimationRef.current = false;
      setDisplayFillHeights(zeroDisplayFills());
      setAllResultsPresented(false);
      if (fillPresentedFallbackRef.current != null) {
        clearTimeout(fillPresentedFallbackRef.current);
        fillPresentedFallbackRef.current = null;
      }
    }
    if (event.type === "all_done") {
      // Never treat all_done as permission to show «Уход» yet.
      setAllResultsPresented(false);
    }
    setCarePhase((prev) => {
      const next = reduceCareActionsPhase(prev, event);
      if (next === "care_button") {
        v3LiveConvergeRef.current = false;
      }
      return next;
    });
  }

  function markAllResultsPresented() {
    if (fillPresentedFallbackRef.current != null) {
      clearTimeout(fillPresentedFallbackRef.current);
      fillPresentedFallbackRef.current = null;
    }
    setAllResultsPresented(true);
  }

  function clearCareDivergeTimer() {
    if (careDivergeTimerRef.current != null) {
      clearTimeout(careDivergeTimerRef.current);
      careDivergeTimerRef.current = null;
    }
    setCareDiverging(false);
  }

  /**
   * Reverse of trio→«Уход»: shovel fades while cubes slide apart, then
   * settle as the inactive ghost row (tutorial + live Care).
   */
  function beginCareShovelDiverge() {
    if (careDiverging || showActivityGhost) return;
    if (!tutorialDone) setTutorialActivitiesExhausted(true);
    setCareDiverging(true);
    if (careDivergeTimerRef.current != null) {
      clearTimeout(careDivergeTimerRef.current);
    }
    careDivergeTimerRef.current = window.setTimeout(() => {
      careDivergeTimerRef.current = null;
      setCareDiverging(false);
      setShowActivityGhost(true);
    }, CARE_DIVERGE_MS);
  }

  function exitPostCareUiForNextCycle() {
    if (!tutorialDone) return;
    // Keep growthTimeoutsRef (XP/mm popup hide timers). Ghost must not be
    // scheduled from v3 claim — only clear the flag if a legacy path set it.
    clearCareDivergeTimer();
    setShowActivityGhost(false);
    dispatchCarePhase({ type: "reset" });
    setShowRewards(false);
    setCareClicked(false);
    setFadeActivities(false);
    const cur = stateRef.current;
    if (cur.game.water || cur.game.sun || cur.game.fertilizer) {
      commitState({
        ...cur,
        game: {
          ...cur.game,
          water: false,
          sun: false,
          fertilizer: false,
        },
      });
    }
  }

  /** Freeze spend seconds for an activity at the moment the minigame opens. */
  function armSpendForActivity(activity: CareActivity, alloc: ActivityEnergyAllocation) {
    pendingSpendRef.current[activity] = alloc[activity];
  }
  const pendingXpRef = useRef<{
    xpGained: number;
    newLevel?: number;
    xpHistory?: unknown[];
    levelUp?: boolean;
    newMM: number;
    newRemainder: number;
    /** When set (v2 Care), apply absolute playerXP instead of += xpGained. */
    playerXpAbsolute?: number;
  } | null>(null);
  /** Claim already wrote tree_growth_mm; freeze badge until the growth spectacle. */
  const deferTreeGrowthUntilSpectacleRef = useRef(false);
  /** Cycle mm frozen at claim time — Step 5 must not re-read a poll-advanced badge. */
  const pendingCareGrowthRef = useRef<{
    fromMm: number;
    delta: number;
    toMm: number;
    remainder: number;
  } | null>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const { layout: fieldLayout, cameraX: fieldCameraX, cameraY: fieldCameraY } =
    useFieldCamera(gameAreaRef);
  const prevLevelRef = useRef(state.game.playerLevel ?? 1);
  const skillScoreRef = useRef<number>(0);
  const waterScoreRef = useRef<number>(0);
  const sunScoreRef = useRef<number>(0);
  const fertilizerScoreRef = useRef<number>(0);
  const treeControls = useAnimation();
  const animFrameRef = useRef<number | null>(null);
  const growthIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const growthTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const displayGrowthMMRef = useRef(state.game.treeGrowthMM ?? 0);
  const [displayGrowthMM, setDisplayGrowthMM] = useState(state.game.treeGrowthMM ?? 0);
  const [appleProgress, setAppleProgress] = useState(
    () => displayAppleProgressPercent(state.game.appleProgress),
  );
  const [appleProgressPulse, setAppleProgressPulse] = useState(false);
  const [appleProgressAnimate, setAppleProgressAnimate] = useState(false);
  const [gearProgressPulse, setGearProgressPulse] = useState(false);
  const [gearProgressAnimate, setGearProgressAnimate] = useState(false);
  const [juiceProgressPulse, setJuiceProgressPulse] = useState(false);
  const [juiceGainPopup, setJuiceGainPopup] = useState(0);
  const [displayedGearProgress, setDisplayedGearProgress] = useState(() =>
    displayGearProgressPercent(
      parseWarehousePublic(state.game.warehouse).gearProgress,
    ),
  );
  /** Hold the sky gear fill until fertilizer «Уход» — finish must not jump it. */
  const gearProgressHoldRef = useRef(false);
  /** Hold the sky apple fill until the tree apple is clicked. */
  const appleProgressUiHoldRef = useRef(false);
  const appleProgressHoldRef = useRef<{ value: number; untilMs: number } | null>(
    null,
  );
  const initialVisualStage = treeStageToVisualIndex(
    resolvePersistedTreeStage({
      treeStage: state.game.treeStage,
      treeGrowthMm: state.game.treeGrowthMM,
    }),
  );
  const [currentStage, setCurrentStage] = useState<0|1|2|3|4>(initialVisualStage);
  const currentStageRef = useRef<0|1|2|3|4>(initialVisualStage);
  const stageTransTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    // Height transition is award-only. Leaving it on would replay leftover
    // from 0% whenever Care / warehouse HUD remounts (clicking the tree).
    setAppleProgressAnimate(false);
    setGearProgressAnimate(false);
  }, [fieldMode]);

  useEffect(() => {
    if (appleProgress > 0) persistAppleProgress(appleProgress);
    // First paint only — keep a visible leftover across F5 before the next claim.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
    };
  }, []);

  // After rewards are claimed, leave post-care UI so the next Care cycle can start.
  // Must NOT run during Tutorial — ghost → care shovel is the tutorial finish path.
  // Must NOT run when pending is already 0 at sessionComplete (short income window):
  // that previously wiped «Уход» and let Metelka steal the ready row.
  // Must NOT run while +₽ income flash (or its hold tail) is up — that remounted
  // muted cubes as active for a frame.
  useEffect(() => {
    if (
      !shouldExitPostCareUi({
        tutorialDone,
        pendingBase: state.game.pendingBaseReward ?? 0,
        pendingBonus: state.game.pendingBonusReward ?? 0,
        showCompletionStage,
        showActivityGhost,
        showCareButton,
        showRewards,
        showIncomePopup: showIncomePopup || incomeUiHold,
      })
    ) {
      return;
    }
    exitPostCareUiForNextCycle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tutorialDone,
    state.game.pendingBaseReward,
    state.game.pendingBonusReward,
    showCompletionStage,
    showActivityGhost,
    showCareButton,
    showRewards,
    showIncomePopup,
    incomeUiHold,
  ]);

  // After third result is on its cube → short hold → converge. Never jump from all_done to «Уход».
  useEffect(() => {
    if (
      !shouldStartCareTransition({
        phase: carePhase,
        allResultsPresented,
      })
    ) {
      return;
    }
    const t = window.setTimeout(() => {
      skipCareFillAnimationRef.current = false;
      // Double rAF: paint resting trio, then add --converging so CSS transition runs.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          dispatchCarePhase({ type: "start_transition" });
        });
      });
    }, CARE_RESULT_HOLD_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carePhase, allResultsPresented]);

  /**
   * activities_completed: keep 1st/2nd fills; force last-completed cube to 0% then target%
   * so CSS height transition actually runs. Gate «Уход» on transitionend / fallback.
   */
  useLayoutEffect(() => {
    if (carePhase !== "activities_completed") return;
    const targets = {
      water: waterResultPct,
      sun: lightResultPct,
      fertilizer: fertilizerResultPct,
    };
    const last = lastCompletedActivityRef.current;
    fillRevealCancelRef.current?.();
    fillRevealCancelRef.current = null;
    if (fillPresentedFallbackRef.current != null) {
      clearTimeout(fillPresentedFallbackRef.current);
      fillPresentedFallbackRef.current = null;
    }

    const skipAnim =
      skipCareFillAnimationRef.current || prefersReducedMotion();

    setDisplayFillHeights(
      displayFillsForCompletedReveal({
        targets,
        lastCompleted: last,
        skipAnimation: skipAnim,
      }),
    );

    if (skipAnim) {
      // Still paint the trio one frame before allowing hold → «Уход».
      const raf = requestAnimationFrame(() => markAllResultsPresented());
      return () => cancelAnimationFrame(raf);
    }

    const cancel = scheduleFillHeightReveal(() => {
      setDisplayFillHeights((d) => ({
        ...d,
        [last]: targets[last] ?? 0,
      }));
      fillPresentedFallbackRef.current = window.setTimeout(() => {
        fillPresentedFallbackRef.current = null;
        markAllResultsPresented();
      }, CARE_FILL_ANIMATION_MS);
    });
    fillRevealCancelRef.current = cancel;
    return () => {
      cancel();
      if (fillRevealCancelRef.current === cancel) fillRevealCancelRef.current = null;
      if (fillPresentedFallbackRef.current != null) {
        clearTimeout(fillPresentedFallbackRef.current);
        fillPresentedFallbackRef.current = null;
      }
    };
  }, [carePhase, waterResultPct, lightResultPct, fertilizerResultPct]);

  useEffect(() => {
    if (carePhase !== "care_transition") return;
    const t = window.setTimeout(() => {
      dispatchCarePhase({ type: "transition_finished" });
    }, CARE_TO_SHOVEL_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carePhase]);

  // (Tutorial minigames are opened by user interaction or handleMinigameComplete, not auto-opened)

  // F5 recovery for Economy v2 Care — skipped entirely when v3 owns the cycle.
  // GET state only; never session/start; never auto-open a minigame.
  useEffect(() => {
    if (!ENABLE_ECONOMY_V2_CARE || !tutorialDone) return;
    if (isEconomyV3GameCycleEnabled(stateRef.current.game.v3Roots)) {
      v2CareRecoveryDoneRef.current = true;
      return;
    }
    if (v2CareRecoveryDoneRef.current) return;
    const care = normalizeV2Care(stateRef.current.game.v2Care);
    if (!care.inProgress && !care.allCompleted) {
      v2CareRecoveryDoneRef.current = true;
      return;
    }
    v2CareRecoveryDoneRef.current = true;

    // Restore dedicated v2 Care scores into local refs for completion UI.
    const scores = care.scores;
    if (typeof scores?.water === "number") {
      waterScoreRef.current = scores.water;
      setWaterResultPct((prev) =>
        mergeActivityFillPercent(prev, activityResultFillPercent(scores.water)),
      );
    }
    if (typeof scores?.sun === "number") {
      sunScoreRef.current = scores.sun;
      setLightResultPct((prev) =>
        mergeActivityFillPercent(prev, activityResultFillPercent(scores.sun)),
      );
    }
    if (typeof scores?.fertilizer === "number") {
      fertilizerScoreRef.current = scores.fertilizer;
      setFertilizerResultPct((prev) =>
        mergeActivityFillPercent(
          prev,
          activityResultFillPercent(scores.fertilizer),
        ),
      );
    }

    commitState(
      applyV2CareSnapshotToState(
        stateRef.current,
        care,
        stateRef.current.game.v2EnergySeconds,
      ),
    );

    let cancelled = false;
    (async () => {
      try {
        if (care.allCompleted && care.cycleId) {
          await finishV2CareOnce(care.cycleId);
          if (cancelled) return;
          const pb = stateRef.current.game.pendingBaseReward ?? 0;
          const pbo = stateRef.current.game.pendingBonusReward ?? 0;
          // Restore «Уход» even when income rounded to 0₽.
          if (
            shouldRestoreCareShovelOnRecovery({
              allCompleted: true,
              hasUnclaimedPending: pb > 0 || pbo > 0,
            })
          ) {
            // F5: show final fills (no 0.9s replay), then short hold → «Уход».
            skipCareFillAnimationRef.current = true;
            dispatchCarePhase({ type: "all_done" });
          }
        }
      } catch (err) {
        if (import.meta.env.DEV) console.warn("[v2 care F5 recovery]", err);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorialDone]);

  function handleTutorialFinish() {
    // Tutorial exit only — never regular Care claimAll / XP queue.
    tutorialRewardActiveRef.current = false;
    tutorialRewardCollectRef.current = { apple: false, coin: false };
    // Keep level / basket / mm chrome once revealed — do not hide for congrats.
    // Keep spent/muted activity cubes — do not flash them “active” under congrats.
    setTutorialActivitiesExhausted(true);
    clearCareRewardPresentationState({
      keepSpentActivities: true,
      keepTutorialFieldChrome: true,
    });
    // Dismiss the "complete" intro card first
    setShowTutorialCompletionCard(false);
    // Show final congratulations window ("Начать играть" / enter game)
    setTimeout(() => setShowTutorialComplete(true), 300);
  }

  /**
   * After tutorial «Уход»: XP flash (claimed skill XP) → +1 мм →
   * 1 apple + 1 coin → finish. No claimAll; XP already applied by claim.
   * Max XP at tutorial preset T=10 × 3 activities × skill 100% = 120.
   */
  function handleTutorialCareRewards(
    scoresOverride?: {
      water: number;
      sun: number;
      fert: number;
      xp: number;
      base: number;
      bonus: number;
      mm: number;
    } | null,
    opts?: { levelUp?: boolean; newLevel?: number },
  ) {
    tutorialRewardActiveRef.current = true;
    tutorialRewardCollectRef.current = { apple: false, coin: false };
    tutorialDemoRewardRef.current = { mm: 0, apples: 0, money: 0 };
    setShowTutorialCompletionCard(false);
    setCareClicked(true);
    setTutorialShowAppleBadge(false);
    setTutorialShowLevelBadge(true);
    setShowActivityGhost(false);

    const fromMM = displayGrowthMMRef.current;
    const toMM = fromMM + 1;
    // Claimed skill XP: T=10 → max 40/activity, 120/cycle at skill 100%.
    const xpAmt = Math.max(0, Math.floor(Number(scoresOverride?.xp) || 0));
    setSessionScores({
      water: scoresOverride?.water ?? 100,
      sun: scoresOverride?.sun ?? 100,
      fert: scoresOverride?.fert ?? 100,
      xp: xpAmt,
      base: scoresOverride?.base ?? 1,
      bonus: scoresOverride?.bonus ?? 0,
      mm: 1,
    });

    // v3 never merged trio→shovel, so never split shovel→trio (Care field
    // is sun-only after tutorial). Mute the same activity row instead.
    if (useV3) {
      setTutorialActivitiesExhausted(true);
      setShowActivityGhost(true);
    } else {
      const ghostTimer = setTimeout(() => {
        if (!tutorialRewardActiveRef.current) return;
        beginCareShovelDiverge();
      }, TUTORIAL_CARE_GHOST_DELAY_MS);
      growthTimeoutsRef.current.push(ghostTimer);
    }

    const startGrowthBeat = () => {
      if (!tutorialRewardActiveRef.current) return;
      // Same as live Care: +N мм above the canopy, then apple + coin.
      setTutorialShowGrowthBadge(true);
      setShowApples(false);
      setShowGrowthAnim(true);
      triggerTreeAnim();

      tutorialDemoRewardRef.current.mm = toMM;
      // Persist +1 мм into live state (tutorial/complete keeps it on the server).
      {
        const cur = stateRef.current;
        commitState({
          ...cur,
          game: { ...cur.game, treeGrowthMM: toMM },
        });
      }
      animateGrowth(fromMM, toMM);
      setMmPopupAmount(1);
      setShowMmPopup(true);
      const hideMm = setTimeout(() => {
        setShowMmPopup(false);
        setMmPopupAmount(0);
      }, 1400);
      growthTimeoutsRef.current.push(hideMm);

      const appleTimer = setTimeout(() => {
        if (!tutorialRewardActiveRef.current) return;
        setShowGrowthAnim(false);
        setTutorialShowAppleBadge(true);
        setAppleCount(2);
        appleCountRef.current = 2;
        applesCreditedThisWaveRef.current = 0;
        collectedAppleIndicesRef.current = [];
        setCollectedAppleIndices([]);
        setFlyingAppleIndices([]);
        setShowApples(true);
        scheduleTreeRewardAutoCollect();
      }, 1800);
      growthTimeoutsRef.current.push(appleTimer);
    };

    // Same XP flash as live Care, then growth beat. XP already on player from claim.
    playSunRewardAnim();
    if (xpAmt > 0) {
      setShowXpPopup(true);
      const xpTimer = setTimeout(() => {
        if (!tutorialRewardActiveRef.current) return;
        setXpGainAmount(xpAmt);
        if (opts?.levelUp && opts.newLevel != null) {
          setLevelUpData({ level: opts.newLevel });
        }
        setShowXpPopup(false);
        startGrowthBeat();
      }, 1400);
      growthTimeoutsRef.current.push(xpTimer);
    } else {
      startGrowthBeat();
    }
  }

  function maybeFinishTutorialRewards() {
    const c = tutorialRewardCollectRef.current;
    if (!tutorialRewardActiveRef.current || !c.apple || !c.coin) return;
    if (appleAutoCollectTimerRef.current) {
      clearTimeout(appleAutoCollectTimerRef.current);
      appleAutoCollectTimerRef.current = null;
    }
    // Let coin fly + chest float settle; longer hold before congrats / chrome reset.
    const doneTimer = setTimeout(() => {
      setShowApples(false);
      collectedAppleIndicesRef.current = [];
      setCollectedAppleIndices([]);
      setFlyingAppleIndices([]);
      handleTutorialFinish();
    }, Math.max(TUTORIAL_REWARD_TO_FINISH_MS, INCOME_CHEST_FLOAT_MS + 400));
    growthTimeoutsRef.current.push(doneTimer);
  }

  function handleTutorialDismiss() {
    setShowTutorialComplete(false);
    // Unlock live chrome gates BEFORE clearing temporary tutorial badges.
    // Otherwise level / basket / mm unmount for a frame (blink) while blur lifts.
    tutorialDoneRef.current = true;
    setTutorialDone(true);
    setTimeout(() => {
      void (async () => {
        // Clear all tutorial UI leftovers so Care returns to normal unlock rules.
        // Must also idle reward presentation (no deferred XP/growth/apples replay).
        // Safe: tutorialDone already keeps level / basket / mm mounted.
        setTutorialActivitiesExhausted(false);
        clearCareRewardPresentationState();
        setTutorialStep(null);
        setShowTutorialCompletionCard(false);
        waterScoreRef.current = 0;
        sunScoreRef.current = 0;
        fertilizerScoreRef.current = 0;
        skillScoreRef.current = 0;
        const storedWait = loadTutorialWaitClock();
        const generationAnchorAt = resolveTutorialGenerationAnchorAt({
          startedAtMs:
            tutorialWaitStartedAtRef.current ?? storedWait?.startedAtMs,
          waitDeadlineMs:
            tutorialWaitDeadlineMsRef.current ?? storedWait?.deadlineMs,
        });
        const compensationClock = loadTutorialCompensationClock();
        try {
          // Continue live root generation from the tutorial 12:00 wait start
          // (e.g. 9:54 remaining → same clock in the main game).
          await api.tutorialComplete({
            generationAnchorAt,
            compensationStartedAt: compensationClock?.startedAtMs,
            compensationEndedAt: compensationClock?.endedAtMs,
          });
          // Server owns the cycle after a successful handoff.
          clearTutorialWaitClock();
          clearTutorialCompensationClock();
          // Tutorial must not seed Metelka financial time — live excess starts at 0.
          resetMetelkaFinancialLive();
        } catch {
          // Still unlock local UI; next getState will reconcile.
          resetMetelkaFinancialLive();
        }
        // Keep deadline seed for V3RootWaitTimer; clear start after handoff.
        tutorialWaitStartedAtRef.current = null;
        // Fresh server snapshot: v3 generation continues from tutorial wait.
        try {
          // Capture before clear — server `0` must not clobber local tutorial collectibles
          // (`??` does not treat 0 as missing).
          const localBefore = stateRef.current;
          const demoKeep = tutorialDemoRewardRef.current;
          const data = await api.getState();
          tutorialDemoRewardRef.current = { mm: 0, apples: 0, money: 0 };
          if (data.exists && data.game) {
            // Keep tutorial мм / apple (1 each). Compensation ₽ comes from the
            // server APR grant — never floor earned to 1₽ (that overwrote 0.01₽).
            const keptMm = Math.max(
              Number(data.game.treeGrowthMM) || 0,
              Number(localBefore.game.treeGrowthMM) || 0,
              Number(demoKeep.mm) || 0,
              1,
            );
            const keptApples = Math.max(
              Number(data.game.totalApples) || 0,
              Number(localBefore.game.totalApples) || 0,
              Number(demoKeep.apples) || 0,
              1,
            );
            const { balance: keptBalance, earned: keptEarned } =
              reconcileTutorialHandoffBalances({
                serverBalance: data.balances?.balance,
                serverEarned: data.balances?.earned,
                localBalance: localBefore.balances.balance,
                localEarned: localBefore.balances.earned,
                demoMoney: demoKeep.money,
              });
            let next: UserState = {
              ...localBefore,
              balances: {
                ...localBefore.balances,
                balance: keptBalance,
                earned: keptEarned,
                ...(data.balances?.startDate != null
                  ? { startDate: data.balances.startDate }
                  : {}),
              },
              history:
                data.history && data.history.length > 0
                  ? data.history
                  : localBefore.history,
              game: {
                ...localBefore.game,
                tutorialDone: true,
                treeGrowthMM: keptMm,
                treeGrowthRemainder: data.game.treeGrowthRemainder ?? 0,
                treeStage: data.game.treeStage ?? localBefore.game.treeStage,
                appleProgress: reconcilePolledAppleProgress({
                  serverProgress: data.game.appleProgress,
                  localProgress: localBefore.game.appleProgress,
                  holdProgress: appleProgressHoldRef.current?.value,
                  holdUntilMs: appleProgressHoldRef.current?.untilMs,
                }),
                totalApples: keptApples,
                playerXP: data.game.playerXP ?? 0,
                playerLevel: data.game.playerLevel ?? 1,
                xpHistory: data.game.xpHistory ?? [],
                pendingBaseReward: 0,
                pendingBonusReward: 0,
                streakDays: data.game.streakDays ?? 0,
                v2Care: emptyV2CareState(),
                v2Roots: emptyV2RootsState(),
                v2EnergySeconds: 0,
                v2EnergyAnchorAt: data.game.v2EnergyAnchorAt ?? null,
                v2Excess: normalizeV2Excess(data.game.v2Excess),
              },
            };
            next = applyEconomyV3FromServerGame(next, data.game);
            // Drop tutorial Care checkmarks so cards show "0 с" again.
            next = applyEconomyV3RootsToState(
              next,
              clearV3CareUiAfterTutorial(next.game.v3Roots),
            );
            // applyEconomyV3 must not drop tutorial collectibles from the merge above.
            next = {
              ...next,
              balances: {
                ...next.balances,
                balance: keptBalance,
                earned: keptEarned,
              },
              game: {
                ...next.game,
                treeGrowthMM: Math.max(Number(next.game.treeGrowthMM) || 0, keptMm),
                totalApples: Math.max(Number(next.game.totalApples) || 0, keptApples),
              },
            };
            if (!isEconomyV3GameCycleEnabled(data.game.v3Roots)) {
              next = applyV2CareSnapshotToState(
                next,
                data.game.v2Care,
                data.game.v2EnergySeconds,
              );
            }
            setTotalApples(next.game.totalApples ?? keptApples);
            syncDisplayedAppleProgress(next.game.appleProgress);
            displayGrowthMMRef.current = next.game.treeGrowthMM ?? keptMm;
            setDisplayGrowthMM(next.game.treeGrowthMM ?? keptMm);
            tutorialDoneRef.current = true;
            setTutorialDone(true);
            commitState(next);
          } else {
            // Offline fallback: keep counters already applied during the reward beat.
            tutorialDoneRef.current = true;
            setTutorialDone(true);
            commitState(
              applyEconomyV3RootsToState(
                {
                  ...stateRef.current,
                  game: {
                    ...stateRef.current.game,
                    tutorialDone: true,
                    pendingBaseReward: 0,
                    pendingBonusReward: 0,
                  },
                },
                clearV3CareUiAfterTutorial(stateRef.current.game.v3Roots),
              ),
            );
          }
        } catch {
          // Keep local tutorial collectibles if refresh fails.
          tutorialDoneRef.current = true;
          setTutorialDone(true);
          commitState(
            applyEconomyV3RootsToState(
              {
                ...stateRef.current,
                game: {
                  ...stateRef.current.game,
                  tutorialDone: true,
                  pendingBaseReward: 0,
                  pendingBonusReward: 0,
                },
              },
              clearV3CareUiAfterTutorial(stateRef.current.game.v3Roots),
            ),
          );
        }
        // Tutorial achievement «Пройти обучение» → pulse achievements button (pending claim).
        checkPendingAchievements();
        // Only open streak widget if it's not the first day
        const todayStr = localCalendarDateISO();
        const accountStartStr = localCalendarDateISO(
          new Date(stateRef.current.balances.startDate),
        );
        if (accountStartStr !== todayStr) {
          localStorage.removeItem("streak_widget_date");
          setShowStreakWidget(true);
        }
      })();
    }, 400);
  }

  useEffect(() => {
    if (!autoClaimedOnLoadRef.current && hasPendingInit && !midCareInit) {
      // Never auto-claim while tutorial is active — pending must stay empty there;
      // if any leaked, tutorial/complete clears it on the server.
      if (!tutorialDone) {
        autoClaimedOnLoadRef.current = true;
        return;
      }
      autoClaimedOnLoadRef.current = true;
      const total = (state.game.pendingBaseReward ?? 0) + (state.game.pendingBonusReward ?? 0);
      setTimeout(() => {
        if (total > 0) {
          setLastIncomeAmount(total);
          // На перезагрузке показываем только доход (без яблок — количество неизвестно)
          setApplePopupCount(0);
          setShowIncomePopup(true);
          setTimeout(() => setShowIncomePopup(false), 1500);
        }
        void handleClaimAll();
      }, 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Removed legacy showCompletionStage → 2.2s merge → shovel timers (caused remount flash).

  const { balances, game } = state;
  const totalBalance = balances.balance;
  const vaultBalance = Math.max(0, Number(balances.vaultBalance) || 0);
  const farmCapital = farmCapitalFromBalances(balances);
  const warehouse = parseWarehousePublic(game.warehouse);
  const factory = parseFactoryPublic(game.factory);
  const displayedJuiceProgress = displayJuiceProgressPercent(factory.juiceProgress);
  const sproutPlanted =
    game.sproutPlanted === true || tutorialDone === true;
  const excessCleaning = isExcessCleaningMode(game.v2Excess);
  const excessResultPending = isExcessResultAvailable(game.v2Excess);
  /**
   * Excess phase: grey flask + capital coin as soon as energy is at shared-pool
   * max (roots and/or buttons), ordinary is full, or excess is available —
   * don't wait for the next settle tick that sets generatingExcess (that lag
   * left the flask gold after transferring a full root onto a button).
   * During Metelka the grey flask label freezes; live elapsed still projects
   * so the flask jumps by the game duration when the session ends.
   */
  const excessUiGrey = shouldGreyV3ExcessFlask({
    v3Roots: game.v3Roots,
    excessCleaning,
    excessAvailable: game.v2Excess?.excessAvailable === true,
    farmCapital,
    tutorialDone,
  });
  const viewMode: FieldMode = excessCleaning ? "dvorishche" : fieldMode;
  useEffect(() => {
    if (viewMode !== "warehouse" || skyHudClosed) {
      setWarehouseStockOpen(false);
      clearWarehouseCapacityGain();
    }
  }, [viewMode, skyHudClosed]);
  const warehouseGears = viewMode === "warehouse";
  const fertilizerBtnIcon = (size = 16) =>
    warehouseGears ? (
      <WarehouseGearIcon size={size} className="fertilizer-icon-lg" />
    ) : (
      <FertilizerIcon size={size} className="fertilizer-icon-lg" filled={false} />
    );
  /** Open object's K — flask, chest, and gold T(K). Дворище shows K_total. */
  const viewCapital = farmCapitalForFieldMode(viewMode, farmCapital);
  /** Cloud chest only while the tutorial still needs the vault→chest drag. */
  const showSkyChest = !tutorialDone;
  /** Grey flask / capital chrome — yard view only (picture stub; count later). */
  const flaskGrey = viewMode === "dvorishche";
  const skyChromeAccent = v3SkyChromeAccent(viewMode, tutorialDone);
  const skyObjectTitle = skyObjectStageLabel({
    mode: viewMode,
    treeStage: currentStage + 1,
    warehouseStage: warehouse.stage,
    factoryStage: factory.stage,
  });

  const financialMintingLive =
    tutorialDone &&
    (game.v3Roots?.excessGate?.generatingExcess === true ||
      isV3CapitalBackedExcessReady(game.v3Roots, farmCapital) ||
      isV3CareCycleHoldingExcess(game.v3Roots, true));
  /**
   * Yard grey flask — always project while the yard is open (tutorial done).
   * Energy-gate flags lagged and froze the label until F5.
   */
  const dvorishcheGreyFlaskMinting = flaskGrey && tutorialDone;
  const excessLiveElapsedMs = readMetelkaFinancialLiveMs({
    serverElapsedMs: Math.max(0, Number(game.v2Excess?.excessElapsedMs) || 0),
    minting: financialMintingLive || dvorishcheGreyFlaskMinting,
    nowMs: now,
  });
  const viewActivityKind = v3VisibleActivityKinds(viewMode, tutorialDone)[0];
  const viewSharedPoolFull =
    viewActivityKind != null &&
    isV3KindSharedPoolFull(game.v3Roots, viewActivityKind);
  const flaskFrozen = shouldFreezeV3FlaskClock({
    flaskGrey,
    financialMintingLive,
    excessCleaning,
    viewCapital,
    viewSharedPoolFull,
  });

  // Freeze only after Excess was actually minting this visit. A first-paint
  // freeze (v3Roots still loading) used to pin leftover clocks and then reject
  // the offline settle catch-up as a dump.
  const seenFinancialMintingRef = useRef(false);
  useEffect(() => {
    if (financialMintingLive || dvorishcheGreyFlaskMinting) {
      seenFinancialMintingRef.current = true;
      return;
    }
    if (seenFinancialMintingRef.current) {
      freezeMetelkaFinancialLive();
      seenFinancialMintingRef.current = false;
    }
  }, [financialMintingLive, dvorishcheGreyFlaskMinting]);

  useEffect(() => {
    if (!financialMintingLive && !flaskGrey) return;
    // Grey flask = 12:00 − financial elapsed; tick in the yard even if minting
    // flags lag, so the label stays locked to debug «Финансовое время».
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [financialMintingLive, flaskGrey]);

  const [vaultTransferBusy, setVaultTransferBusy] = useState(false);
  const [farmCapitalBusy, setFarmCapitalBusy] = useState(false);
  const [warehouseBusy, setWarehouseBusy] = useState(false);
  const [plantSproutBusy, setPlantSproutBusy] = useState(false);
  const [sproutRising, setSproutRising] = useState(false);
  const plantLockRef = useRef(false);
  const plantRevealTimersRef = useRef<number[]>([]);
  /** Blocks F5-resolve from jumping to capital-transfer mid plant scene. */
  const plantRevealHoldRef = useRef(false);

  function clearPlantRevealTimers() {
    for (const id of plantRevealTimersRef.current) {
      window.clearTimeout(id);
    }
    plantRevealTimersRef.current = [];
  }

  useEffect(() => () => clearPlantRevealTimers(), []);

  function beginSproutPlantReveal(balancesPatch?: {
    balance?: number;
    vaultBalance?: number;
    earned?: number;
  }) {
    // Start underground masked so the wipe can rise after the sprout appears.
    plantRevealHoldRef.current = true;
    setSproutRising(true);
    setUndergroundRootsMasked(true);
    commitState({
      ...stateRef.current,
      balances: {
        ...stateRef.current.balances,
        ...(balancesPatch?.balance != null
          ? { balance: balancesPatch.balance }
          : {}),
        ...(balancesPatch?.vaultBalance != null
          ? { vaultBalance: balancesPatch.vaultBalance }
          : {}),
        ...(balancesPatch?.earned != null
          ? { earned: balancesPatch.earned }
          : {}),
      },
      game: {
        ...stateRef.current.game,
        sproutPlanted: true,
      },
    });
    clearPlantRevealTimers();
    // Tree → pause → roots wipe → pause → next hint.
    plantRevealTimersRef.current.push(
      window.setTimeout(() => {
        setSproutRising(false);
      }, SPROUT_PLANT_RISE_MS + 40),
    );
    plantRevealTimersRef.current.push(
      window.setTimeout(() => {
        setUndergroundRootsMasked(false);
      }, sproutPlantRootsStartMs()),
    );
    plantRevealTimersRef.current.push(
      window.setTimeout(() => {
        plantRevealHoldRef.current = false;
        setCapitalTransferPhase("energy-explain");
        setTutorialStep("capital-transfer");
      }, sproutPlantHintStartMs()),
    );
  }

  async function handlePlantSprout() {
    if (plantLockRef.current || plantSproutBusy || sproutPlanted) return;
    plantLockRef.current = true;
    setPlantSproutBusy(true);
    // Optimistic UI — do not block the plant beat on a stale api-server build.
    beginSproutPlantReveal();
    try {
      const res = await api.plantTutorialSprout();
      commitState({
        ...stateRef.current,
        balances: {
          ...stateRef.current.balances,
          balance: res.balances.balance,
          vaultBalance: res.balances.vaultBalance,
          earned: res.balances.earned,
        },
        game: {
          ...stateRef.current.game,
          sproutPlanted: true,
        },
      });
    } catch (err) {
      console.warn("[tutorial] plant sprout API failed (UI already advanced)", err);
    } finally {
      setPlantSproutBusy(false);
    }
  }

  async function handleFarmCapitalAssign(input: {
    object: "safe" | "tree" | "storage" | "juice" | "cleaner";
    amount: number;
  }) {
    if (farmCapitalBusy) return;
    setFarmCapitalBusy(true);
    try {
      const res = await api.assignFarmCapital(input);
      commitState({
        ...stateRef.current,
        balances: {
          ...stateRef.current.balances,
          balance: res.balances.balance,
          vaultBalance: res.balances.vaultBalance,
          earned: res.balances.earned,
          farmCapital: res.farmCapital,
        },
      });
      void syncRootsFromServer();
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[farm-capital] assign failed", err);
      }
    } finally {
      setFarmCapitalBusy(false);
    }
  }

  async function handleUseWarehouseGear() {
    if (warehouseBusy) return;
    setWarehouseBusy(true);
    try {
      const prevCapacity = parseWarehousePublic(
        stateRef.current.game.warehouse,
      ).capacity;
      const res = await api.useWarehouseGears(1);
      commitState(applyWarehouseToState(stateRef.current, res.warehouse));
      setTotalApples(res.warehouse.apples);
      const awarded = warehouseCapacityAwarded(
        prevCapacity,
        res.warehouse.capacity,
      );
      if (awarded > 0) {
        flashWarehouseCapacityGain(awarded);
      }
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[warehouse] use-gears failed", err);
      }
    } finally {
      setWarehouseBusy(false);
    }
  }

  async function handleVaultCapitalTransfer() {
    if (vaultTransferBusy || vaultBalance <= 0) return;
    setVaultTransferBusy(true);
    setCoinDropTargetActive(false);
    try {
      const res = await api.transferTutorialCapitalVault();
      const transferredCapital = Math.max(
        0,
        Number(res.balances.balance) || 0,
      );
      commitState({
        ...stateRef.current,
        balances: {
          ...stateRef.current.balances,
          balance: res.balances.balance,
          vaultBalance: res.balances.vaultBalance,
          earned: res.balances.earned,
        },
        game: {
          ...stateRef.current.game,
          sproutPlanted: res.sproutPlanted === true,
        },
      });
      // Reset energy cycle to full T(K) for the amount now on the tree
      // (100k → 12:00; other amounts follow the same formula).
      dropStaleTutorialWaitClock();
      const clock = armTutorialWaitClock(Date.now(), transferredCapital);
      tutorialWaitStartedRef.current = true;
      tutorialWaitStartedAtRef.current = clock.startedAtMs;
      tutorialWaitDeadlineMsRef.current = clock.deadlineMs;
      setTutorialTimerKind("wait");
      setTutorialFillDeadlineMs(clock.deadlineMs);
      void api.armTutorialV3Wait(clock.startedAtMs).catch((err) => {
        if (import.meta.env.DEV) {
          console.warn("[v3 tutorial] arm-wait after capital failed", err);
        }
      });
      markTutorialCompensationStarted(
        Date.now(),
        transferredCapital > 0 ? transferredCapital : 100_000,
      );
      setCapitalTransferPhase("energy-explain");
      setTutorialStep("intro");
    } catch {
      // stay on capital-transfer
    } finally {
      setVaultTransferBusy(false);
    }
  }

  // Cleaning needs the Metelka row — reopen the sky HUD and unmask the wipe.
  useEffect(() => {
    if (excessCleaning) {
      setUndergroundRootsMasked(false);
      setSkyHudClosed(false);
    }
  }, [excessCleaning]);

  const [excessAckBusy, setExcessAckBusy] = useState(false);
  const [metelkaRewardFloats, setMetelkaRewardFloats] = useState<
    ExcessRewardFloat[]
  >([]);
  const metelkaFloatTimersRef = useRef<Map<string, number>>(new Map());

  function pushMetelkaRewardFloats(floats: ExcessRewardFloat[]) {
    if (floats.length === 0) return;
    setMetelkaRewardFloats((prev) => [...prev, ...floats]);
    for (const f of floats) {
      const prevTimer = metelkaFloatTimersRef.current.get(f.id);
      if (prevTimer != null) window.clearTimeout(prevTimer);
      const timer = window.setTimeout(() => {
        metelkaFloatTimersRef.current.delete(f.id);
        setMetelkaRewardFloats((prev) => prev.filter((x) => x.id !== f.id));
      }, EXCESS_REWARD_FLOAT_MS);
      metelkaFloatTimersRef.current.set(f.id, timer);
    }
  }

  useEffect(() => {
    return () => {
      for (const t of metelkaFloatTimersRef.current.values()) {
        window.clearTimeout(t);
      }
      metelkaFloatTimersRef.current.clear();
    };
  }, []);

  const [metelkaFinishError, setMetelkaFinishError] = useState<string | null>(
    null,
  );

  const excessFinishGuardRef = useRef(
    createExcessFinishGuard(async (sessionKey) => {
      const liveKey = excessSessionFinishKey(
        stateRef.current.game.v2Excess?.session,
      );
      // Debug reset / superseded session — ignore without locking.
      if (liveKey !== sessionKey) return;

      const applyFinishSuccess = (input: {
        excess: ReturnType<typeof normalizeV2Excess>;
        metelkaPendingReward?: Parameters<
          typeof normalizeMetelkaPendingReward
        >[0];
        balances?: { balance: number; earned: number };
      }) => {
        // Re-check after await: stale finish must not restore overlay.
        if (
          excessSessionFinishKey(stateRef.current.game.v2Excess?.session) !==
          sessionKey
        ) {
          return;
        }
        if (input.excess.session?.active === true) {
          throw new Error(
            "Сессия Метёлки ещё активна после finish — повторная попытка",
          );
        }
        const pending = normalizeMetelkaPendingReward(input.metelkaPendingReward);
        const prev = stateRef.current;
        const nextState = applyEconomyV2ExcessDebugToState(prev, {
          v2Excess: input.excess,
        });
        // Paid Metelka window is gone — sync live financial clock to the
        // post-finish ledger (usually 0). Without this the grey flask kept
        // projecting the pre-Metelka elapsed.
        const paidElapsedMs = Math.max(
          0,
          Number(input.excess.excessElapsedMs) || 0,
        );
        if (paidElapsedMs <= 0) {
          resetMetelkaFinancialLive();
        } else {
          adoptMetelkaFinancialLiveMs(paidElapsedMs, Date.now(), false, {
            force: true,
          });
        }
        commitState({
          ...nextState,
          balances: {
            ...prev.balances,
            balance:
              input.balances?.balance ?? prev.balances.balance,
            earned: input.balances?.earned ?? prev.balances.earned,
          },
          game: {
            ...nextState.game,
            metelkaPendingReward: pending,
          },
        });
        setMetelkaClaimError(null);
        setMetelkaFinishError(null);
      };

      try {
        const res = await api.finishEconomyV2ExcessSession();
        if (
          excessSessionFinishKey(stateRef.current.game.v2Excess?.session) !==
          sessionKey
        ) {
          return;
        }
        applyFinishSuccess({
          excess: normalizeV2Excess(res.excess),
          metelkaPendingReward: res.metelkaPendingReward,
          balances: res.balances,
        });
      } catch (err) {
        // Stale after debug — swallow.
        if (
          excessSessionFinishKey(stateRef.current.game.v2Excess?.session) !==
          sessionKey
        ) {
          return;
        }
        // Resync: backend may already have closed the session.
        try {
          const data = await api.getState();
          if (
            excessSessionFinishKey(stateRef.current.game.v2Excess?.session) !==
            sessionKey
          ) {
            return;
          }
          if (data.game?.v2Excess) {
            const synced = normalizeV2Excess(data.game.v2Excess);
            if (synced.session?.active !== true) {
              applyFinishSuccess({
                excess: synced,
                metelkaPendingReward: data.game.metelkaPendingReward,
                balances: data.balances
                  ? {
                      balance: data.balances.balance,
                      earned: data.balances.earned,
                    }
                  : undefined,
              });
              return;
            }
          }
        } catch {
          // keep original finish error
        }
        throw err instanceof Error
          ? err
          : new Error("Не удалось завершить Метёлку");
      }
    }),
  );

  // Bind guard to session identity; reset when idle (not on every tick).
  const excessSessionActive = game.v2Excess?.session?.active === true;
  const excessSessionKey = excessSessionFinishKey(game.v2Excess?.session);
  useEffect(() => {
    if (excessSessionActive && excessSessionKey != null) {
      setMetelkaFinishError(null);
      return;
    }
    if (!excessSessionActive && !excessResultPending) {
      excessFinishGuardRef.current.reset();
    }
  }, [excessSessionActive, excessSessionKey, excessResultPending]);

  function requestMetelkaFinishFromState(
    excess: typeof game.v2Excess,
  ): void {
    if (!shouldRequestExcessFinish(excess)) return;
    const key = excessSessionFinishKey(excess?.session);
    if (key == null) return;
    excessFinishGuardRef.current.requestFinish({
      sessionKey: key,
      force: shouldForceExcessFinish(excess),
    });
  }

  // Auto-finish: deadline (remainingMs) or all webs cleared — including reload.
  useEffect(() => {
    requestMetelkaFinishFromState(game.v2Excess);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional session fields
  }, [
    excessSessionActive,
    excessResultPending,
    game.v2Excess?.session?.startedAt,
    game.v2Excess?.session?.presetSeconds,
    game.v2Excess?.session?.remainingWebCount,
    game.v2Excess?.session?.clearedWebCount,
    game.v2Excess?.result?.available,
  ]);

  // Tick while cleaning so timer-0 finish is not stuck on a stale render.
  useEffect(() => {
    if (!excessSessionActive || excessResultPending) return;
    const id = window.setInterval(() => {
      const excess = stateRef.current.game.v2Excess;
      requestMetelkaFinishFromState(excess);
      const key = excessSessionFinishKey(excess?.session);
      const err = excessFinishGuardRef.current.getLastError();
      if (err && key && !excessFinishGuardRef.current.getFinished(key)) {
        setMetelkaFinishError(err);
      }
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excessSessionActive, excessResultPending]);

  // One finish XP animation per claimToken. Visual only — does not mutate playerXP.
  // Uses the same field XP path as Care (showXpPopup), then LevelWidget float.
  const metelkaPending = game.metelkaPendingReward;
  const metelkaPendingActive = isMetelkaPendingRewardActive(metelkaPending);
  const metelkaAsShovel = shouldRenderMetelkaAsShovel(metelkaPending);
  const metelkaCoinVisible = metelkaPendingActive && !metelkaAsShovel;

  function flashMetelkaFinishXp(
    pending: typeof metelkaPending,
  ) {
    const token = metelkaPendingClaimToken(pending);
    if (token == null) return;
    const xp = Math.floor(Number(pending?.xpAmount) || 0);
    if (xp <= 0) return;
    if (hasMetelkaXpAnimationShown(token)) return;
    if (metelkaXpAnimTokenRef.current === token) return;
    metelkaXpAnimTokenRef.current = token;
    markMetelkaXpAnimationShown(token);
    setXpFlashAmount(xp);
    setShowXpPopup(true);
    setXpGainAmount(xp);
    window.setTimeout(() => {
      setShowXpPopup(false);
      setXpFlashAmount(null);
    }, 1400);
  }

  function confirmMetelkaShovel() {
    const pending = stateRef.current.game.metelkaPendingReward;
    const token = metelkaPendingClaimToken(pending);
    if (token == null) return;
    markMetelkaShovelConfirmed(token);
    // Play +N оп before claim closes pending (the effect would otherwise abort).
    flashMetelkaFinishXp(pending);
    setMetelkaShovelNonce((n) => n + 1);
    window.setTimeout(() => {
      void handleClaimMetelkaPendingReward();
    }, 0);
  }
  useEffect(() => {
    if (!shouldShowMetelkaFinishXpAnimation(metelkaPending)) return;
    const token = metelkaPendingClaimToken(metelkaPending);
    if (token == null) return;
    if (metelkaXpAnimTokenRef.current === token) return;
    const xp = Math.floor(Number(metelkaPending?.xpAmount) || 0);
    if (xp <= 0) return;

    let cancelled = false;
    metelkaXpAnimTokenRef.current = token;
    setXpFlashAmount(xp);
    setShowXpPopup(true);
    setXpGainAmount(xp);

    // Mark only after the effect survives Strict Mode's immediate cleanup.
    const markTimer = window.setTimeout(() => {
      if (cancelled) return;
      markMetelkaXpAnimationShown(token);
    }, 0);

    const hideTimer = window.setTimeout(() => {
      if (cancelled) return;
      setShowXpPopup(false);
      setXpFlashAmount(null);
    }, 1400);

    return () => {
      cancelled = true;
      window.clearTimeout(markTimer);
      window.clearTimeout(hideTimer);
      if (!hasMetelkaXpAnimationShown(token)) {
        metelkaXpAnimTokenRef.current = null;
        unmarkMetelkaXpAnimationShown(token);
      }
    };
  }, [
    metelkaPending?.active,
    metelkaPending?.claimToken,
    metelkaPending?.xpAmount,
  ]);

  // Finish v2 settles immediately (no result card). Legacy may leave pending result.

  async function handleClaimMetelkaPendingReward() {
    const pending = stateRef.current.game.metelkaPendingReward;
    const token = metelkaPendingClaimToken(pending);
    if (!token || metelkaClaimBusy) return;
    flashMetelkaFinishXp(pending);
    setMetelkaClaimBusy(true);
    setMetelkaClaimError(null);
    try {
      const res = await api.claimMetelkaPendingReward(token);
      const cur = stateRef.current;
      const prevLevel = cur.game.playerLevel ?? 1;
      const today = new Date().toLocaleDateString("ru-RU");
      const moneyGained = res.moneyGained > 0 ? res.moneyGained : 0;
      const nextHistory =
        moneyGained > 0
          ? [{ date: today, amount: moneyGained, type: "metelka" as const }, ...cur.history].slice(
              0,
              30,
            )
          : cur.history;
      commitState({
        ...cur,
        balances: {
          ...cur.balances,
          balance: res.balances.balance,
          vaultBalance:
            res.balances.vaultBalance ??
            (cur.balances.vaultBalance ?? 0) + moneyGained,
          earned: res.balances.earned,
          farmCapital:
            res.farmCapital ??
            applyVaultIncomeToFarmCapital(
              cur.balances.farmCapital,
              moneyGained,
            ),
        },
        game: applyMetelkaClaimToGameState(cur.game, res),
        history: nextHistory,
      });
      // Reconcile excessAvailable / metelkaCycle with server after local unlock.
      if (tutorialDoneRef.current) {
        void syncRootsFromServer();
      }
      if (moneyGained > 0) {
        playCoinIncomeFeedback(moneyGained, "stone");
        setHistoryNotif(true);
      }
      if (res.playerLevel > prevLevel) {
        setLevelUpData({ level: res.playerLevel });
      }
      setMetelkaClaimError(null);
    } catch (err: any) {
      const code = err?.code != null ? String(err.code) : "";
      if (
        code === "metelka_pending_reward_already_claimed" ||
        code === "metelka_pending_reward_not_found"
      ) {
        try {
          const data = await api.getState();
          const synced = normalizeMetelkaPendingReward(
            data.game?.metelkaPendingReward,
          );
          const cur = stateRef.current;
          commitState({
            ...cur,
            ...(data.balances
              ? {
                  balances: {
                    ...cur.balances,
                    balance: data.balances.balance,
                    vaultBalance:
                      data.balances.vaultBalance ?? cur.balances.vaultBalance,
                    earned: data.balances.earned,
                    farmCapital:
                      data.balances.farmCapital ?? cur.balances.farmCapital,
                  },
                }
              : {}),
            game: {
              ...cur.game,
              ...(data.game?.playerXP != null
                ? { playerXP: data.game.playerXP }
                : {}),
              ...(data.game?.playerLevel != null
                ? { playerLevel: data.game.playerLevel }
                : {}),
              metelkaPendingReward: synced,
            },
          });
          if (!isMetelkaPendingRewardActive(synced)) {
            setMetelkaClaimError(null);
            return;
          }
        } catch {
          // keep coin; show message below
        }
      }
      setMetelkaClaimError(metelkaClaimErrorMessage(err));
    } finally {
      setMetelkaClaimBusy(false);
    }
  }

  claimMetelkaCoinRef.current = () => {
    void handleClaimMetelkaPendingReward();
  };

  const metelkaAwaitingClaim =
    isMetelkaPendingClaimable(metelkaPending) && !metelkaAsShovel;

  // Auto-claim after «Уход» — money coin on the house, or XP-only pending.
  useEffect(() => {
    if (!metelkaAwaitingClaim || metelkaClaimBusy) {
      if (metelkaCoinAutoClaimTimerRef.current) {
        clearTimeout(metelkaCoinAutoClaimTimerRef.current);
        metelkaCoinAutoClaimTimerRef.current = null;
      }
      return;
    }
    if (metelkaCoinAutoClaimTimerRef.current) {
      clearTimeout(metelkaCoinAutoClaimTimerRef.current);
    }
    metelkaCoinAutoClaimTimerRef.current = setTimeout(() => {
      metelkaCoinAutoClaimTimerRef.current = null;
      claimMetelkaCoinRef.current();
    }, METELKA_COIN_AUTO_CLAIM_MS);
    return () => {
      if (metelkaCoinAutoClaimTimerRef.current) {
        clearTimeout(metelkaCoinAutoClaimTimerRef.current);
        metelkaCoinAutoClaimTimerRef.current = null;
      }
    };
  }, [metelkaAwaitingClaim, metelkaClaimBusy, metelkaPending?.claimToken]);

  async function handleAcknowledgeExcessResult() {
    if (excessAckBusy) return;
    setExcessAckBusy(true);
    try {
      const pendingPaid =
        Number(
          game.v2Excess?.result?.income?.total?.paid ??
            game.v2Excess?.result?.income?.paid,
        ) || 0;
      const res = await api.acknowledgeEconomyV2ExcessResult();
      commitState({
        ...applyEconomyV2ExcessDebugToState(stateRef.current, {
          v2Excess: normalizeV2Excess(res.excess),
        }),
        balances: {
          ...stateRef.current.balances,
          balance: res.balances.balance,
          earned: res.balances.earned,
        },
      });
      excessFinishGuardRef.current.reset();
      if (res.paidIncomeApplied > 0) {
        playCoinIncomeFeedback(res.paidIncomeApplied);
      } else if (pendingPaid > 0 && res.paidIncomeApplied === 0) {
        // already applied — no replay
      }
    } catch {
      // ignore
    } finally {
      setExcessAckBusy(false);
    }
  }

  useEffect(() => {
    const cur = game.playerLevel ?? 1;
    if (cur > prevLevelRef.current) {
      setLevelUpData({ level: cur });
    }
    prevLevelRef.current = cur;
  }, [game.playerLevel]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const mm = game.treeGrowthMM ?? 0;
    // While Care growth spectacle is queued, keep the badge frozen even if
    // game.treeGrowthMM briefly matches the server absolute.
    if (
      deferTreeGrowthUntilSpectacleRef.current ||
      showGrowthAnimRef.current
    ) {
      return;
    }

    // Sync display counter (animates if different from current display)
    if (mm !== displayGrowthMMRef.current) {
      const from = displayGrowthMMRef.current;
      displayGrowthMMRef.current = mm;
      setDisplayGrowthMM(mm);
      if (mm > from) animateGrowth(from, mm);
    }

    // Stage graphic follows accumulated mm (tree_stage is the cached band).
    const newStage = treeStageToVisualIndex(
      resolvePersistedTreeStage({
        treeStage: stateRef.current.game.treeStage,
        treeGrowthMm: mm,
      }),
    );
    if (newStage !== currentStageRef.current) {
      stageTransTimers.current.forEach(clearTimeout);
      const deferMs = resolveTreeStageSwapDelayMs({
        growthAnimActive: showGrowthAnimRef.current,
      });
      const applyStage = () => {
        currentStageRef.current = newStage;
        setCurrentStage(newStage);
      };
      if (deferMs > 0) {
        stageTransTimers.current = [setTimeout(applyStage, deferMs)];
      } else {
        stageTransTimers.current = [];
        applyStage();
      }
    }
  }, [game.treeGrowthMM, game.treeStage]);

  // Check for claimable achievements (dot on the achievements button)
  function checkPendingAchievements() {
    const localTutorialDone = tutorialDoneRef.current;
    api.getAchievements().then(data => {
      const counts = { ...(data.counts as Record<string, number>) };
      // After tutorial dismiss local unlock can lead the achievements payload;
      // treat tutorial as done so the achievements button pulses immediately.
      if (localTutorialDone && !(counts.tutorial_done > 0)) {
        counts.tutorial_done = 1;
      }
      const claimed = data.claimed;
      const hasPending = ACHIEVEMENTS.some((a) =>
        isAchievementClaimable(a, counts, claimed),
      );
      setHasPendingAchievements(hasPending);
    }).catch(() => {});
  }
  useEffect(() => {
    checkPendingAchievements();
  }, [game.lastSessionTime, warehouse.stage, factory.stage, game.treeGrowthMM]);
  // After tutorial unlock — pulse level badge for «Пройти обучение».
  useEffect(() => {
    if (!tutorialDone) return;
    checkPendingAchievements();
  }, [tutorialDone]);

  const locked = isSessionLocked(game.lastSessionTime, now);

  /** Exclusive: when true, entire Care/session cycle is v3-only (v2 is fallback). */
  const useV3 = isEconomyV3GameCycleEnabled(game.v3Roots);
  const v3ShovelKind = useV3
    ? (["water", "sun", "fertilizer"] as const).find((k) =>
        shouldRenderV3ActivityAsShovel(k, game.v3Roots, tutorialDone),
      ) ?? null
    : null;
  const useLegacyCare = mayUseLegacyCareSessionFlow(game.v3Roots);
  /** Primary v3 roots UI — same gate as useV3. Never mount RootEnergyLayer / bank UI. */
  const useV3RootsUi = useV3;
  /** Legacy underground scene (soil lift) — shared by v3 roots layout + v2 fallback. */
  const useUndergroundRootsScene =
    useV3RootsUi ||
    ENABLE_ECONOMY_V2_ROOT_COLLECTION ||
    SHOW_ECONOMY_V2_MOCKS;

  const v3RootsRefreshAtRef = useRef(0);
  /** One-shot heal when local UI unlocked tutorial but server complete failed (42P08). */
  const tutorialCompleteHealRef = useRef(false);
  // Heal stuck tutorial_done=false so accumulating/countdown can start after UI unlock.
  useEffect(() => {
    if (!useV3RootsUi || !tutorialDone) return;
    if (tutorialCompleteHealRef.current) return;
    if (game.v3Roots?.generation?.accumulating === true) return;
    void syncRootsFromServer();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot heal via syncRootsFromServer
  }, [useV3RootsUi, tutorialDone]);
  // Keep waiting/generate aligned with server clock (insurance unfreeze / accumulate).
  useEffect(() => {
    if (!useV3RootsUi) return;
    const decision = shouldRefreshV3RootsFromClock(
      game.v3Roots,
      now,
      v3RootsRefreshAtRef.current,
      farmCapital,
    );
    if (!decision.refresh) return;
    v3RootsRefreshAtRef.current = now;
    void syncRootsFromServer();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- syncRootsFromServer uses stateRef
  }, [
    now,
    useV3RootsUi,
    game.v3Roots?.generation?.frozenAt,
    game.v3Roots?.generation?.insuranceDeadlineAt,
    game.v3Roots?.generation?.accumulating,
    farmCapitalSnapshotKey(farmCapital),
  ]);
  /** v2 MockLayer only — never under v3. */
  const useV2MockRootsLayer =
    !useV3RootsUi &&
    !ENABLE_ECONOMY_V2_ROOT_COLLECTION &&
    SHOW_ECONOMY_V2_MOCKS;

  // v3: never read the live energy bank for Care locks / allocation.
  const v2EnergySeconds = useLegacyCare
    ? floorV2EnergySeconds(game.v2EnergySeconds)
    : 0;

  const v2Care = useLegacyCare
    ? normalizeV2Care(game.v2Care)
    : emptyV2CareState();
  const v2CareActive =
    useLegacyCare && ENABLE_ECONOMY_V2_CARE && v2Care.inProgress;

  // Server snapshot during an active v2 Care cycle — never recompute from live energy.
  // Mock-only path may still use live allocation for preview when Care API is off.
  // When v3 owns the cycle: never allocate from v2 bank.
  const v2Alloc: ActivityEnergyAllocation | null = !useLegacyCare
    ? null
    : ENABLE_ECONOMY_V2_CARE
      ? v2CareActive
        ? {
            water: v2Care.allocation.waterSeconds,
            sun: v2Care.allocation.sunSeconds,
            fertilizer: v2Care.allocation.fertilizerSeconds,
          }
        : null
      : SHOW_ECONOMY_V2_MOCKS
        ? computeLiveAllocation(v2EnergySeconds, {
            water: !!game.water,
            sun: !!game.sun,
            fertilizer: !!game.fertilizer,
          })
        : null;

  const v2HasUnclaimedPending =
    (game.pendingBaseReward ?? 0) > 0 || (game.pendingBonusReward ?? 0) > 0;
  /** v2 Care: need 15 whole seconds and no unclaimed pending. Mid-cycle ignores this gate. */
  const v2CareStartBlocked =
    useLegacyCare &&
    ENABLE_ECONOMY_V2_CARE &&
    !v2CareActive &&
    (!canStartV2Care(v2EnergySeconds) || v2HasUnclaimedPending);
  /** Legacy mock gate (only when Care API is off). */
  const v2MockEnergyBlocked =
    useLegacyCare &&
    !ENABLE_ECONOMY_V2_CARE &&
    SHOW_ECONOMY_V2_MOCKS &&
    v2EnergySeconds < 1;
  const activitiesLocked = !useLegacyCare
    ? false
    : ENABLE_ECONOMY_V2_CARE
      ? v2CareStartBlocked
      : SHOW_ECONOMY_V2_MOCKS
        ? v2MockEnergyBlocked
        : locked;
  const nextTime = getNextSessionTime(game.lastSessionTime);
  const msLeft = nextTime ? Math.max(0, nextTime - now) : null;
  /**
   * Mid-session cube row is v2/v1 only.
   * v3 stays on the ready activity-card row (reserves / completed).
   */
  const careCycleActiveUi = !useLegacyCare
    ? false
    : ENABLE_ECONOMY_V2_CARE
      ? v2CareActive && !v2Care.allCompleted
      : !!game.sessionInProgress;
  const sessionUiActive = !useLegacyCare
    ? false
    : careCycleActiveUi ||
      (ENABLE_ECONOMY_V2_CARE && v2Care.allCompleted) ||
      (!ENABLE_ECONOMY_V2_CARE && !!game.sessionInProgress);

  /** v3 activity cards when server enables v3 (preview env unused). */
  const useV3ActivityCards = shouldUseV3ActivityCardUi(
    SHOW_ECONOMY_V3_ROOTS_PREVIEW,
    game.v3Roots,
  );

  /** Server preset for the open v3 Care minigame (if any). */
  const v3CarePresetSeconds = (() => {
    const s = game.v3Roots?.careSession;
    if (!s || s.activity == null) return null;
    if (s.status !== "active" && s.status !== "completed") return null;
    const n = Math.floor(Number(s.presetSeconds) || 0);
    return n >= 5 ? n : null;
  })();
  /** Tutorial included: duration follows collected energy, not a hard 10s. */
  const v3MinigameDurationSec = useV3
    ? resolveV3CareMinigameDurationSec(v3CarePresetSeconds, tutorialDone)
    : null;

  // F5 / reload: restore active minigame or completed→acknowledge without re-start.
  // Runs after Tutorial is done, or during v3 Tutorial live Care (server is SoT).
  useEffect(() => {
    if (!useV3RootsUi) return;
    if (!tutorialDone && !isV3TutorialLiveCareStep(tutorialStep)) return;
    const snap = game.v3Roots;
    if (!snap || snap.enabled !== true) return;
    const recovery = resolveV3CareRecovery(snap);
    if (recovery.type === "none") {
      v3RecoveredSessionRef.current = null;
      return;
    }
    const key = `${recovery.type}:${recovery.activity}:${snap.careSession.startedAt ?? ""}:${snap.careSession.status}:${snap.careSession.finishedAt ?? ""}`;
    if (v3RecoveredSessionRef.current === key) return;
    v3RecoveredSessionRef.current = key;

    if (recovery.type === "open-minigame") {
      setActiveMinigame((cur) => cur ?? recovery.activity);
      return;
    }
    if (recovery.type === "await-acknowledge") {
      const score =
        recovery.skill != null && Number.isFinite(recovery.skill)
          ? Math.round(recovery.skill * 100)
          : 0;
      const pct = activityResultFillPercent(score);
      const act = recovery.activity;
      lastCompletedActivityRef.current = act;
      if (act === "water") setWaterResultPct(pct);
      if (act === "sun") setLightResultPct(pct);
      if (act === "fertilizer") setFertilizerResultPct(pct);
      setDisplayFillHeights((d) => ({ ...d, [act]: pct }));
      setV3PendingAck(act);
      if (!shouldAutoAckV3CareActivity(act, tutorialDone)) {
        // Live factory / warehouse: completed session is «Уход», not auto-ack.
        const g = stateRef.current.game;
        if (act === "water" || act === "fertilizer") {
          const live = productionPayoutRef.current;
          // Live finish already stored server XP. Do not wipe it with 0 —
          // this effect also runs after a same-session v3Roots commit.
          if (live != null && live.xp > 0) {
            return;
          }
          productionPayoutRef.current = {
            xp: resolveV3ProductionActivityXp({
              activity: act,
              v3Roots: snap,
            }),
            base: Math.max(0, Number(g.pendingBaseReward) || 0),
            bonus: Math.max(0, Number(g.pendingBonusReward) || 0),
            playerXp: Math.max(0, Math.floor(Number(g.playerXP) || 0)),
            playerLevel: Math.max(1, Math.floor(Number(g.playerLevel) || 1)),
            gearAward: live?.gearAward ?? 0,
          };
        }
        return;
      }
      // Auto-ack so a missed timeout / remount cannot leave the trio stuck
      // without «Уход» (ready cycle + pending completed session).
      window.setTimeout(() => {
        void acknowledgeV3CareActivityOnce(act);
      }, 1000);
    }
  }, [game.v3Roots, tutorialDone, tutorialStep]);

  // F5 / reload: Care cycle ready → shovel; finished → preview; claimed → ack (no re-claim).
  useEffect(() => {
    if (!useV3RootsUi) return;
    if (!tutorialDone && tutorialStep !== "complete") return;
    const snap = game.v3Roots;
    if (!snap || snap.enabled !== true) return;
    const recovery = resolveV3CareCycleRecovery(snap);
    if (recovery.type === "none") {
      v3CycleRecoveredRef.current = null;
      // Idle cycle: drop stale result overlays so a new reserve fill
      // does not paint white «done» shells over thematic colors.
      // Keep fills while «Уход» / converge chrome still needs quality wash.
      const acts = snap.careCycle?.activities;
      const anyDone =
        acts?.water?.completed === true ||
        acts?.sun?.completed === true ||
        acts?.fertilizer?.completed === true;
      const keepShovelFill =
        carePhaseShowsShovel(carePhase) ||
        carePhase === "care_transition" ||
        carePhase === "activities_completed" ||
        shouldShowV3CareShovel(snap) ||
        shouldShowV3RewardPreview(snap);
      if (!anyDone && !isV3CareSessionBlocking(snap) && !keepShovelFill) {
        setWaterResultPct(null);
        setLightResultPct(null);
        setFertilizerResultPct(null);
        setDisplayFillHeights(zeroDisplayFills());
      }
      return;
    }
    const cycle = snap.careCycle;
    const key = `${recovery.type}:${cycle?.status ?? ""}:${cycle?.finishedAt ?? ""}:${cycle?.claim?.claimedAt ?? ""}:${cycle?.claim?.claimed ? 1 : 0}`;

    // Live trio→«Уход»: hold + merge owns the row. Do not stamp recovered or
    // call restore_shovel — that was skipping the converge after the pause.
    if (
      v3LiveConvergeRef.current &&
      (recovery.type === "show-shovel" ||
        recovery.type === "show-reward-preview")
    ) {
      return;
    }

    if (v3CycleRecoveredRef.current === key) return;
    v3CycleRecoveredRef.current = key;

    if (recovery.type === "acknowledge-cycle") {
      // Claim already acks with skipUiExit so the XP → growth → +мм queue
      // can run. A second ack here would reset chrome and kill the timer.
      if (
        deferTreeGrowthUntilSpectacleRef.current ||
        showGrowthAnimRef.current
      ) {
        return;
      }
      void acknowledgeV3CareCycleOnce();
      return;
    }
    if (recovery.type === "show-reward-preview") {
      applyV3RewardPreviewToUi(snap);
      return;
    }
    if (recovery.type === "show-shovel") {
      // Sun slot itself is «Уход» — stay on the activity row.
      return;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.v3Roots, tutorialDone, tutorialStep, carePhase]);

  // F5: restore v3 Tutorial step from server snapshot.
  // Never regress (Care shovel can clear roots → resolve="intro" — tip must not return).
  useEffect(() => {
    if (tutorialDone || !useV3) return;
    // Live plant scene: keep plant-sprout until the staged timers finish.
    if (plantRevealHoldRef.current) return;
    const next = resolveV3TutorialStepFromServer({
      tutorialDone: false,
      v3Roots: game.v3Roots,
      sproutPlanted: game.sproutPlanted === true,
      vaultBalance: balances.vaultBalance,
    });
    if (next == null || next === "welcome") return;
    setTutorialStep((cur) =>
      shouldApplyResolvedV3TutorialStep(cur, next) ? next : cur,
    );
  }, [
    game.v3Roots,
    game.sproutPlanted,
    balances.vaultBalance,
    tutorialDone,
    useV3,
  ]);

  // v3 Tutorial: flask T(K) drives root energy grants (one root per cycle).
  const [tutorialFillDeadlineMs, setTutorialFillDeadlineMs] = useState<
    number | null
  >(null);
  const [tutorialTimerKind, setTutorialTimerKind] =
    useState<TutorialV3TimerKind | null>(null);
  const tutorialTimerKindRef = useRef<TutorialV3TimerKind | null>(null);
  /** After capital transfer: clock button shortens each flask cycle to 5s. */
  const [tutorialFastFill, setTutorialFastFill] = useState(false);
  const tutorialFastFillRef = useRef(false);
  /** One-shot: once the purple clock is pressed, never show it again this life. */
  const [tutorialFastFillUsed, setTutorialFastFillUsed] = useState(() =>
    loadTutorialFastFillUsed(),
  );
  const tutorialFastFillUsedRef = useRef(tutorialFastFillUsed);
  tutorialFastFillUsedRef.current = tutorialFastFillUsed;

  // Debug fill / excess phase during live play: drop the gold tutorial capsule
  // so the grey flask binds to financial time. Never during tutorial itself.
  useEffect(() => {
    if (excessCleaning) setFieldMode("dvorishche");
  }, [excessCleaning]);

  useEffect(() => {
    persistDvorishcheYardUi({
      reserveSeconds: metelkaReserveSeconds,
      fieldMode,
    });
  }, [metelkaReserveSeconds, fieldMode]);

  useEffect(() => {
    if (excessTransferring) return;
    setMetelkaDisplaySeconds(metelkaReserveSeconds);
  }, [metelkaReserveSeconds, excessTransferring]);

  useEffect(() => {
    const sessionActive = game.v2Excess?.session?.active === true;
    if (sessionActive) {
      setExcessTransferring(false);
      setExcessTransferHoldSeconds(0);
    } else if (excessSessionActiveRef.current) {
      setMetelkaReserveSeconds(0);
      setExcessTransferring(false);
      setExcessTransferHoldSeconds(0);
    }
    excessSessionActiveRef.current = sessionActive;
    const excess = game.v2Excess;
    if (excess == null) return;
    const live = dvorishcheColumnLiveSeconds(excess, excessLiveElapsedMs);
    if (!sessionActive && live <= 0) {
      setMetelkaReserveSeconds(0);
      setExcessTransferring(false);
      setExcessTransferHoldSeconds(0);
      return;
    }
    if (!sessionActive) {
      setMetelkaReserveSeconds((prev) =>
        clampDvorishcheMetelkaReserve(prev, live),
      );
    }
  }, [
    game.v2Excess,
    game.v2Excess?.session?.active,
    game.v2Excess?.excessSeconds,
    game.v2Excess?.excessElapsedMs,
    excessLiveElapsedMs,
  ]);
  /** Absolute start of the tutorial energy wait — handed to tutorial/complete. */
  const tutorialWaitStartedRef = useRef(false);
  const tutorialWaitStartedAtRef = useRef<number | null>(null);
  /** Absolute wait deadline — seeds live V3RootWaitTimer after dismiss. */
  const tutorialWaitDeadlineMsRef = useRef<number | null>(null);
  // F5 during tutorial wait: restore clock before any re-arm can invent a new 12:00.
  // After tutorial, the live generation snapshot owns the flask — do not re-seed
  // a leftover 10:xx deadline (factory remount would freeze gold at 10:00).
  if (
    !tutorialDone &&
    (tutorialWaitStartedAtRef.current == null ||
      tutorialWaitDeadlineMsRef.current == null)
  ) {
    const stored = loadTutorialWaitClock();
    if (stored) {
      tutorialWaitStartedAtRef.current = stored.startedAtMs;
      tutorialWaitDeadlineMsRef.current = stored.deadlineMs;
      tutorialWaitStartedRef.current = true;
    }
  }
  useEffect(() => {
    if (!tutorialDone) return;
    const id = window.setTimeout(() => {
      tutorialWaitDeadlineMsRef.current = null;
    }, V3_ROOT_WAIT_HANDOFF_PROTECT_MS);
    return () => window.clearTimeout(id);
  }, [tutorialDone]);
  useEffect(() => {
    tutorialTimerKindRef.current = tutorialTimerKind;
  }, [tutorialTimerKind]);

  const persistTutorialRootsAll = () => {
    // Upgrade stale 5s fills → 10s before collect / activity presets.
    void api
      .prepareTutorialV3({ all: true })
      .then((allPrepared) => {
        const cur = stateRef.current.game.v3Roots;
        if (!cur || !allPrepared.v3Roots) return;
        commitState(
          applyEconomyV3RootsToState(
            stateRef.current,
            mergeTutorialRootsPreserveFill(cur, allPrepared.v3Roots),
          ),
        );
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.warn("[v3 tutorial] prepare-all failed", err);
        }
      });
  };

  const dropStaleTutorialWaitClock = () => {
    clearTutorialWaitClock();
    clearTutorialCompensationClock();
    clearTutorialFastFillUsed();
    tutorialWaitStartedRef.current = false;
    tutorialWaitStartedAtRef.current = null;
    tutorialWaitDeadlineMsRef.current = null;
    tutorialFastFillRef.current = false;
    setTutorialFastFill(false);
    tutorialFastFillUsedRef.current = false;
    setTutorialFastFillUsed(false);
  };

  const startTutorialWaitCountdown = () => {
    // Idempotent + F5-safe: restore sessionStorage clock; never re-arm a fresh cycle.
    const waitCapital = Number(stateRef.current.balances.balance) || 0;
    const waitMs = tutorialWaitMsForCapital(waitCapital);
    let armedStartedAt: number | null = null;
    if (!tutorialWaitStartedRef.current) {
      tutorialWaitStartedRef.current = true;
      const clock = armTutorialWaitClock(Date.now(), waitCapital);
      tutorialWaitStartedAtRef.current = clock.startedAtMs;
      tutorialWaitDeadlineMsRef.current = clock.deadlineMs;
      armedStartedAt = clock.startedAtMs;
      setTutorialTimerKind("wait");
      setTutorialFillDeadlineMs(clock.deadlineMs);
    } else if (tutorialTimerKindRef.current !== "wait") {
      // Stuck on expired fill "1" after step raced away from intro.
      const clock =
        loadTutorialWaitClock() ??
        (() => {
          const startedAt =
            tutorialWaitStartedAtRef.current ?? Date.now();
          const next = {
            startedAtMs: startedAt,
            deadlineMs: startedAt + waitMs,
          };
          persistTutorialWaitClock(next);
          return next;
        })();
      tutorialWaitStartedAtRef.current = clock.startedAtMs;
      tutorialWaitDeadlineMsRef.current = clock.deadlineMs;
      armedStartedAt = clock.startedAtMs;
      setTutorialTimerKind("wait");
      setTutorialFillDeadlineMs(clock.deadlineMs);
    } else {
      // Remount / Strict Mode: kind is already "wait" but React state may
      // have lost the deadline — re-bind the capsule from the persisted clock.
      const clock =
        loadTutorialWaitClock() ??
        (tutorialWaitStartedAtRef.current != null &&
        tutorialWaitDeadlineMsRef.current != null
          ? {
              startedAtMs: tutorialWaitStartedAtRef.current,
              deadlineMs: tutorialWaitDeadlineMsRef.current,
            }
          : null);
      if (clock) {
        tutorialWaitStartedAtRef.current = clock.startedAtMs;
        tutorialWaitDeadlineMsRef.current = clock.deadlineMs;
        setTutorialFillDeadlineMs(clock.deadlineMs);
        setTutorialTimerKind("wait");
      }
      armedStartedAt = tutorialWaitStartedAtRef.current;
    }
    // Persist wait start as generation anchor (main-game settle after cycle).
    if (armedStartedAt != null) {
      void api.armTutorialV3Wait(armedStartedAt).catch((err) => {
        if (import.meta.env.DEV) {
          console.warn("[v3 tutorial] arm-wait failed", err);
        }
      });
    }
  };

  const tutorialWaitEnergySyncRef = useRef(false);

  const rearmTutorialWaitCycle = (capital: number) => {
    const stillStaging =
      nextV3TutorialFillKind(stateRef.current.game.v3Roots) != null;
    const cycleMs =
      tutorialFastFillRef.current && stillStaging
        ? TUTORIAL_V3_FILL_MS
        : tutorialWaitMsForCapital(capital);
    const startedAt =
      tutorialWaitStartedAtRef.current != null &&
      Number.isFinite(tutorialWaitStartedAtRef.current)
        ? tutorialWaitStartedAtRef.current
        : Date.now();
    const nextAt =
      Date.now() +
      (Number.isFinite(cycleMs) && cycleMs > 0 ? cycleMs : TUTORIAL_V3_WAIT_MS);
    tutorialWaitStartedAtRef.current = startedAt;
    tutorialWaitDeadlineMsRef.current = nextAt;
    tutorialWaitStartedRef.current = true;
    persistTutorialWaitClock({
      startedAtMs: startedAt,
      deadlineMs: nextAt,
    });
    setTutorialTimerKind("wait");
    setTutorialFillDeadlineMs(nextAt);
  };

  /** Clock button: remaining wait becomes 5s; each beat still grants 10s on a root. */
  const startTutorialFastFill = () => {
    if (tutorialDone || tutorialFastFillRef.current) return;
    if (tutorialFastFillUsedRef.current) return;
    if ((Number(stateRef.current.balances.balance) || 0) <= 0) return;
    if (nextV3TutorialFillKind(stateRef.current.game.v3Roots) == null) return;
    tutorialFastFillRef.current = true;
    setTutorialFastFill(true);
    tutorialFastFillUsedRef.current = true;
    setTutorialFastFillUsed(true);
    persistTutorialFastFillUsed();
    const now = Date.now();
    const nextAt = now + TUTORIAL_V3_FILL_MS;
    tutorialWaitStartedRef.current = true;
    if (
      tutorialWaitStartedAtRef.current == null ||
      !Number.isFinite(tutorialWaitStartedAtRef.current)
    ) {
      tutorialWaitStartedAtRef.current = now;
    }
    tutorialWaitDeadlineMsRef.current = nextAt;
    persistTutorialWaitClock({
      startedAtMs: tutorialWaitStartedAtRef.current,
      deadlineMs: nextAt,
    });
    setTutorialTimerKind("wait");
    setTutorialFillDeadlineMs(nextAt);
  };

  const grantTutorialRootFromFlask = async (kind: EconomyV3RootKind) => {
    const startSnap = stateRef.current.game.v3Roots;
    const fromSec = Number(startSnap?.roots?.[kind]?.seconds) || 0;
    const cap = Number(startSnap?.roots?.[kind]?.capacitySeconds) || 25;
    const targetSec = tutorialGrantTargetSeconds(fromSec, cap);
    const popStart = Date.now();
    const popEnd = popStart + TUTORIAL_V3_ROOT_POP_MS;
    if (fromSec + 0.01 < targetSec) {
      while (Date.now() < popEnd) {
        const t = Math.min(
          1,
          (Date.now() - popStart) / TUTORIAL_V3_ROOT_POP_MS,
        );
        const cur = stateRef.current;
        const snap = cur.game.v3Roots;
        if (snap && snap.enabled === true) {
          commitState(
            applyEconomyV3RootsToState(
              cur,
              withTutorialRootSeconds(
                snap,
                kind,
                fromSec + (targetSec - fromSec) * t,
              ),
            ),
          );
        }
        await new Promise<void>((r) => window.setTimeout(r, 32));
      }
    }
    {
      const cur = stateRef.current;
      const snap = cur.game.v3Roots;
      if (snap && snap.enabled === true) {
        commitState(
          applyEconomyV3RootsToState(
            cur,
            withTutorialRootSeconds(snap, kind, targetSec),
          ),
        );
      }
    }
    try {
      const prepared = await api.prepareTutorialV3({ kind });
      const local = stateRef.current.game.v3Roots;
      if (local && prepared.v3Roots) {
        commitState(
          applyEconomyV3RootsToState(
            stateRef.current,
            mergeStagedTutorialPrepare(local, kind, prepared.v3Roots),
          ),
        );
      }
    } catch {
      /* local grant is SoT; transfer path also bumps grants */
    }
  };

  /**
   * Before vault→chest transfer, capital on the tree is 0 → T(0)=60:00.
   * Show that cycle on the flask (not idle "—:—") until the player moves capital.
   */
  useEffect(() => {
    if (tutorialDone || !useV3) return;
    if (tutorialStep !== "capital-transfer") return;
    if ((Number(balances.balance) || 0) > 0) return;

    const wantMs = tutorialWaitMsForCapital(0);
    const now = Date.now();
    let clock = loadTutorialWaitClock(now);
    const dur = clock != null ? clock.deadlineMs - clock.startedAtMs : 0;
    if (!clock || Math.abs(dur - wantMs) >= 2000) {
      clearTutorialWaitClock();
      clock = armTutorialWaitClock(now, 0);
    }
    tutorialWaitStartedRef.current = true;
    tutorialWaitStartedAtRef.current = clock.startedAtMs;
    tutorialWaitDeadlineMsRef.current = clock.deadlineMs;
    setTutorialTimerKind("wait");
    setTutorialFillDeadlineMs(clock.deadlineMs);
  }, [tutorialDone, useV3, tutorialStep, balances.balance]);

  /**
   * Flask cycle hit 0 — only then grant tutorial root energy (or settle).
   * Roots must NOT auto-fill on a separate 5s timer.
   */
  useEffect(() => {
    if (tutorialDone || !useV3) return;
    if (tutorialTimerKind !== "wait" || tutorialFillDeadlineMs == null) return;

    const tick = () => {
      if (Date.now() < tutorialFillDeadlineMs) return;
      if (tutorialWaitEnergySyncRef.current) return;
      tutorialWaitEnergySyncRef.current = true;
      const startedAt = tutorialWaitStartedAtRef.current;
      void (async () => {
        try {
          const capitalOnTree =
            Number(stateRef.current.balances.balance) || 0;

          // Pre-transfer: display-only T(0) — re-arm, do not fill roots.
          if (
            tutorialStep === "capital-transfer" ||
            capitalOnTree <= 0
          ) {
            clearTutorialWaitClock();
            const clock = armTutorialWaitClock(Date.now(), 0);
            tutorialWaitStartedRef.current = true;
            tutorialWaitStartedAtRef.current = clock.startedAtMs;
            tutorialWaitDeadlineMsRef.current = clock.deadlineMs;
            setTutorialTimerKind("wait");
            setTutorialFillDeadlineMs(clock.deadlineMs);
            return;
          }

          const fillKind = nextV3TutorialFillKind(
            stateRef.current.game.v3Roots,
          );
          if (fillKind != null) {
            await grantTutorialRootFromFlask(fillKind);
            // Collect tip only after the last root has its 10s preset.
            if (
              areV3TutorialRootsEnergyReady(stateRef.current.game.v3Roots)
            ) {
              setTutorialStep((s) =>
                s === "intro" || s == null || s === "welcome"
                  ? "v3-root-water"
                  : s,
              );
              persistTutorialRootsAll();
              tutorialFastFillRef.current = false;
              setTutorialFastFill(false);
            }
            rearmTutorialWaitCycle(capitalOnTree);
            return;
          }

          // All tutorial roots ready — settle like main game.
          const compClock = loadTutorialCompensationClock();
          const startGoldFlask =
            compClock != null && compClock.endedAtMs == null;
          const res = await api.syncTutorialV3WaitEnergy(startedAt, {
            startGoldFlask,
          });
          if (startGoldFlask) {
            markTutorialCompensationEnded(Date.now());
          }
          const cur = stateRef.current;
          if (res.v3Roots) {
            commitState(applyEconomyV3RootsToState(cur, res.v3Roots));
          }
          const nextAtRaw = res.v3Roots?.generation?.nextWholeSecondAt;
          const parsedNext = nextAtRaw ? Date.parse(nextAtRaw) : NaN;
          const cycleSec =
            res.v3Roots?.generation?.cycleDurationSeconds ??
            tutorialWaitSecondsForCapital(capitalOnTree);
          const nextAt =
            Number.isFinite(parsedNext) && parsedNext > Date.now() - 2000
              ? parsedNext
              : Date.now() +
                Math.max(1, Number(cycleSec) || TUTORIAL_V3_WAIT_SECONDS) *
                  1000;
          tutorialWaitDeadlineMsRef.current = nextAt;
          setTutorialFillDeadlineMs(nextAt);
          if (startedAt != null) {
            persistTutorialWaitClock({
              startedAtMs: startedAt,
              deadlineMs: nextAt,
            });
          }
        } catch (err) {
          if (import.meta.env.DEV) {
            console.warn("[v3 tutorial] flask-cycle grant/sync failed", err);
          }
        } finally {
          tutorialWaitEnergySyncRef.current = false;
        }
      })();
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tutorialDone,
    useV3,
    tutorialStep,
    tutorialTimerKind,
    tutorialFillDeadlineMs,
  ]);

  // Repair: F5 / step advance can cancel the wait capsule — re-arm from capital.
  useEffect(() => {
    if (tutorialDone || !useV3) {
      tutorialWaitStartedRef.current = false;
      tutorialFastFillRef.current = false;
      setTutorialFastFill(false);
      if (tutorialDone) {
        clearTutorialFastFillUsed();
        tutorialFastFillUsedRef.current = false;
        setTutorialFastFillUsed(false);
      }
      // Keep tutorialWaitStartedAtRef until dismiss sends it to tutorial/complete.
      setTutorialFillDeadlineMs(null);
      setTutorialTimerKind(null);
      return;
    }
    // Excess/grey already owns the flask — do not re-arm the gold tutorial wait.
    if (tutorialDone && flaskGrey) return;
    if (
      tutorialWaitStartedRef.current &&
      tutorialTimerKind === "wait" &&
      tutorialFillDeadlineMs != null
    ) {
      return;
    }
    const capitalOnTree = Number(balances.balance) || 0;
    if (capitalOnTree > 0 || tutorialStep === "capital-transfer") {
      startTutorialWaitCountdown();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tutorialDone,
    useV3,
    game.v3Roots,
    tutorialTimerKind,
    flaskGrey,
    balances.balance,
    tutorialStep,
  ]);

  /**
   * After capital transfer: keep T(K) on the flask. Root presets fill only when
   * that cycle hits 0 (see flask-cycle effect above) — no separate 5s auto-fill.
   */
  const tutorialEnergyBootstrap =
    !tutorialDone &&
    useV3 &&
    tutorialStep != null &&
    !isV3TutorialPreEnergyStep(tutorialStep);

  useEffect(() => {
    if (!tutorialEnergyBootstrap) return;
    const capitalOnTree = Number(stateRef.current.balances.balance) || 0;
    if (capitalOnTree <= 0) return;

    if (
      tutorialTimerKindRef.current === "wait" &&
      tutorialFillDeadlineMs != null
    ) {
      return;
    }
    startTutorialWaitCountdown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorialEnergyBootstrap]);

  /** Excess must not replace Care while mid-cycle or awaiting «Уход». */
  const metelkaBlockedByCare = useV3
    ? v3CareBlocksMetelka(game.v3Roots) ||
      !!activeMinigame ||
      !!v3PendingAck ||
      v3CareBusy ||
      showCompletionStage ||
      showCareButton ||
      showActivityGhost
    : careCycleBlocksMetelka({
        careInProgress: ENABLE_ECONOMY_V2_CARE
          ? v2Care.inProgress
          : !!game.sessionInProgress,
        allActivitiesDone: ENABLE_ECONOMY_V2_CARE
          ? v2Care.allCompleted || allActivitiesDone(v2Care.completed)
          : !!(game.water && game.sun && game.fertilizer && game.sessionInProgress),
        showCompletionStage,
        showCareButton,
        showActivityGhost,
        hasUnclaimedPending: v2HasUnclaimedPending,
      }) ||
      !!activeMinigame;

  /**
   * Server Care cycle already ready/finished. Used to keep Metelka / activity
   * cards from stealing the row — «Уход» itself only mounts after care_button
   * (live trio must hold → converge first; F5 uses restore_shovel).
   */
  const v3ServerWantsCareShovel =
    useV3 &&
    (shouldShowV3CareShovel(game.v3Roots) ||
      shouldShowV3RewardPreview(game.v3Roots) ||
      shouldAcknowledgeV3CareCycle(game.v3Roots));
  const showCareShovelUi = showCareButton;
  /** Muted spent cubes (ghost) — sticky in tutorial after «Уход» diverge. */
  const showSpentActivityGhost =
    showActivityGhost || tutorialActivitiesExhausted || incomeUiHold;

  const sessionMax = balances.balance * 0.15 / 365 / 3;
  const actionsLeft = !useLegacyCare
    ? 0
    : ENABLE_ECONOMY_V2_CARE
      ? v2CareActionsLeft(v2Care)
      : getSessionActionsLeft(game);

  // Compute stored sessions dynamically (missed sessions accumulate until played)
  // When lastSessionTime is null (never played) fall back to startDate — mirrors server logic.
  // v3 cycle does not use missed/stored sessions for Care gating.
  const computedMissed = (() => {
    if (useV3) return 0;
    if (game.sessionInProgress) return game.missedSessions ?? 0;
    const referenceTime = game.lastSessionTime ?? balances.startDate ?? null;
    if (!referenceTime) return game.missedSessions ?? 0;
    const elapsed = now - referenceTime;
    const additionalMissed = Math.max(0, Math.floor(elapsed / SESSION_COOLDOWN_MS) - 1);
    return (game.missedSessions ?? 0) + additionalMissed;
  })();
  const storedSessions = useV3 ? 0 : 1 + computedMissed;
  const pendingStoredSessions = useV3 ? 0 : (game.pendingStoredSessions ?? 1);

  useEffect(() => {
    if (!import.meta.env.DEV || useV3) return;
    console.log("[Dev] /game/state session fields", {
      missedSessions: game.missedSessions,
      lastSessionTime: game.lastSessionTime,
      sessionInProgress: game.sessionInProgress,
      pendingStoredSessions,
      water: game.water,
      sun: game.sun,
      fertilizer: game.fertilizer,
      computedMissed,
      storedSessions,
      locked: isSessionLocked(game.lastSessionTime, Date.now()),
    });
  }, [
    useV3,
    game.missedSessions,
    game.lastSessionTime,
    game.sessionInProgress,
    game.water,
    game.sun,
    game.fertilizer,
    pendingStoredSessions,
    computedMissed,
    storedSessions,
  ]);

  const pendingBase = game.pendingBaseReward ?? 0;
  const pendingBonus = game.pendingBonusReward ?? 0;

  function addFloater(label: string, x: number, y: number, opts?: { big?: boolean; gold?: boolean }) {
    const id = ++floaterRef.current;
    setFloaters(f => [...f, { id, x, y, label, ...opts }]);
    setTimeout(() => setFloaters(f => f.filter(fl => fl.id !== id)), 1200);
  }

  function animateGrowth(fromMM: number, toMM: number) {
    if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
    if (fromMM === toMM) return;
    const start = performance.now();
    const duration = 750;
    function tick(now: number) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(fromMM + (toMM - fromMM) * eased);
      displayGrowthMMRef.current = current;
      setDisplayGrowthMM(current);
      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(tick);
      } else {
        animFrameRef.current = null;
      }
    }
    animFrameRef.current = requestAnimationFrame(tick);
  }

  function triggerTreeAnim() {
    void treeControls.start({
      scale: [1, 1.13, 1],
      y: [0, -12, 0],
      filter: [
        "drop-shadow(0 0 0px rgba(34,197,94,0))",
        "drop-shadow(0 0 14px rgba(34,197,94,0.85))",
        "drop-shadow(0 0 0px rgba(34,197,94,0))",
      ],
      transition: { duration: 0.75, times: [0, 0.38, 1], ease: "easeOut" },
    });
  }

  /** Place +₽ at the capital-face midline, left of the chest (flask if hidden). */
  function measureIncomePopupAnchor(): { x: number; y: number } | null {
    const host = capitalChestHostRef.current ?? capitalFlaskHostRef.current;
    const area = gameAreaRef.current;
    if (!host || !area) return null;
    const hr = host.getBoundingClientRect();
    const ar = area.getBoundingClientRect();
    const faceRaw = getComputedStyle(host)
      .getPropertyValue("--v3-chest-face-height")
      .trim();
    const face = Number.parseFloat(faceRaw);
    const facePx = Number.isFinite(face) && face > 0 ? face : 56;
    return {
      x: hr.left - ar.left,
      y: hr.bottom - ar.top - facePx / 2,
    };
  }

  function clearIncomeUiHoldTimers() {
    if (incomePopupHideRef.current != null) {
      clearTimeout(incomePopupHideRef.current);
      incomePopupHideRef.current = null;
    }
    if (incomeUiHoldClearRef.current != null) {
      clearTimeout(incomeUiHoldClearRef.current);
      incomeUiHoldClearRef.current = null;
    }
  }

  /** Hide +₽ flash, then keep muted cubes a beat so post-care exit cannot blink. */
  function scheduleIncomePopupHide(ms = 1500) {
    clearIncomeUiHoldTimers();
    incomePopupHideRef.current = setTimeout(() => {
      incomePopupHideRef.current = null;
      setShowIncomePopup(false);
      setIncomePopupAnchor(null);
      incomeUiHoldClearRef.current = setTimeout(() => {
        incomeUiHoldClearRef.current = null;
        // Exit chrome in the same turn as releasing the hold — otherwise one
        // paint has ghost off + showRewards still true → empty row → ready blink.
        if (
          shouldExitPostCareUi({
            tutorialDone,
            pendingBase: stateRef.current.game.pendingBaseReward ?? 0,
            pendingBonus: stateRef.current.game.pendingBonusReward ?? 0,
            showCompletionStage,
            showActivityGhost,
            showCareButton,
            showRewards,
            showIncomePopup: false,
          })
        ) {
          exitPostCareUiForNextCycle();
        }
        setIncomeUiHold(false);
      }, 350);
    }, ms);
  }

  /** Single income flash: beige field-income-popup (no second float). */
  function playCoinIncomeFeedback(
    amount: number,
    tone: "gold" | "stone" = "gold",
  ) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return;
    setLastIncomeAmount(n);
    setIncomePopupTone(tone);
    setIncomePopupKey((k) => k + 1);
    setCapitalBumpToken((t) => t + 1);
    // Hold muted activity cubes for the whole flash (claimAll races otherwise).
    setIncomeUiHold(true);
    // Outside the roots wipe-layer — Framer clip-path clips overflow.
    setIncomePopupAnchor(measureIncomePopupAnchor());
    setShowIncomePopup(true);
    scheduleIncomePopupHide(1500);
  }

  // Remeasure after paint — first credit can race before chest host layout settles.
  useLayoutEffect(() => {
    if (!showIncomePopup) return;
    const next = measureIncomePopupAnchor();
    if (next) setIncomePopupAnchor(next);
  }, [showIncomePopup, incomePopupKey]);

  function claimApplesAndIncome(opts?: { creditRemainingApples?: boolean }) {
    const redsInWave = Math.max(0, appleCountRef.current - 1);
    // Coin click: income only. Apple +N popup / basket only when reds are
    // clicked (or auto-collect explicitly asks to credit remaining).
    const creditRemainingApples = opts?.creditRemainingApples === true;
    const redsToCredit = creditRemainingApples
      ? Math.max(0, redsInWave - applesCreditedThisWaveRef.current)
      : 0;
    const cur = stateRef.current;
    const pendingTotal =
      (cur.game.pendingBaseReward ?? 0) + (cur.game.pendingBonusReward ?? 0);
    // Fallback to sessionScores if pending was cleared early (ack / poll race).
    const scoresTotal =
      (sessionScores?.base ?? 0) + (sessionScores?.bonus ?? 0);
    const total = pendingTotal > 0 ? pendingTotal : scoresTotal;
    // Same beige income popup as Metelka / care income.
    // Only playCoinIncomeFeedback / scheduleIncomePopupHide may clear +₽ —
    // a second setTimeout here raced the hold and flashed active activity cubes.
    // Free energy (0 ₽) must not flash a coin.
    if (total > 0) {
      playCoinIncomeFeedback(total);
    }
    if (redsToCredit > 0) {
      applesCreditedThisWaveRef.current += redsToCredit;
      setApplePopupCount(redsToCredit);
      setShowApplePopup(true);
      setTimeout(() => setShowApplePopup(false), 1500);
    }
    setHistoryHighlight(true);
    setTimeout(() => setHistoryHighlight(false), 2800);
    // Only enter rewards-hide if still in post-care UI (not already returned to new-care buttons).
    if (showActivityGhost || showCareButton || showCompletionStage) {
      setShowRewards(true);
    }
    // Persist full wave red count with income; UI basket catches up on red drags.
    void handleClaimAll(0);
    // Hide overlay only when all apples are collected.
    // Remaining tokens keep the appearance-time 60s auto-collect (do not restart).
    const allCollected = collectedAppleIndicesRef.current.length >= appleCountRef.current;
    if (allCollected) {
      rewardAppleWaveActiveRef.current = false;
      if (appleAutoCollectTimerRef.current) {
        clearTimeout(appleAutoCollectTimerRef.current);
        appleAutoCollectTimerRef.current = null;
      }
      setTimeout(() => {
        setShowApples(false);
        collectedAppleIndicesRef.current = [];
        setCollectedAppleIndices([]);
        setFlyingAppleIndices([]);
      }, 600);
    }
  }

  const REWARD_COLLECT_PULSE_MS = 450;

  function clearRewardCollectPulse() {
    if (applePulseClearRef.current) {
      clearTimeout(applePulseClearRef.current);
      applePulseClearRef.current = null;
    }
    if (coinPulseClearRef.current) {
      clearTimeout(coinPulseClearRef.current);
      coinPulseClearRef.current = null;
    }
    if (rewardCollectingClearRef.current) {
      clearTimeout(rewardCollectingClearRef.current);
      rewardCollectingClearRef.current = null;
    }
    setAppleDropTargetActive(false);
    setCoinDropTargetActive(false);
    setCollectingMetelkaCoin(false);
    setRewardCollecting(false);
    setVaultCapitalDragging(false);
  }

  function pulseRewardCollect(kind: "apple" | "gold-coin" | "stone-coin") {
    setRewardCollecting(true);
    if (rewardCollectingClearRef.current) {
      clearTimeout(rewardCollectingClearRef.current);
    }
    rewardCollectingClearRef.current = setTimeout(() => {
      setRewardCollecting(false);
      rewardCollectingClearRef.current = null;
    }, REWARD_COLLECT_PULSE_MS);

    if (kind === "apple") {
      setAppleDropTargetActive(true);
      if (applePulseClearRef.current) clearTimeout(applePulseClearRef.current);
      applePulseClearRef.current = setTimeout(() => {
        setAppleDropTargetActive(false);
        applePulseClearRef.current = null;
      }, REWARD_COLLECT_PULSE_MS);
      return;
    }
    setCollectingMetelkaCoin(kind === "stone-coin");
    setCoinDropTargetActive(true);
    if (coinPulseClearRef.current) clearTimeout(coinPulseClearRef.current);
    coinPulseClearRef.current = setTimeout(() => {
      setCoinDropTargetActive(false);
      setCollectingMetelkaCoin(false);
      coinPulseClearRef.current = null;
    }, REWARD_COLLECT_PULSE_MS);
  }

  /**
   * Credit a tree reward token on click (tutorial + live).
   * Apples fly to the basket; Care coin flies to the chest lock.
   * Metelka coin: click via MetelkaRewardCoin → onClaim.
   */
  function handleAppleClick(appleIdx: number) {
    if (collectedAppleIndicesRef.current.includes(appleIdx)) return;
    const isCoin =
      rewardWaveHasIncomeCoinRef.current &&
      appleIdx === appleCountRef.current - 1;
    if (!isCoin) playAppleProgressAward();
    pulseRewardCollect(isCoin ? "gold-coin" : "apple");
    // Mark as manually collected so exit animation flies toward resources.
    // Ref updates now (idempotent credit); React collected state waits one frame
    // so AnimatePresence exit still sees custom.manual / custom.coin.
    setFlyingAppleIndices((f) => [...f, appleIdx]);
    const next = [...collectedAppleIndicesRef.current, appleIdx];
    collectedAppleIndicesRef.current = next;
    requestAnimationFrame(() => {
      setCollectedAppleIndices([...collectedAppleIndicesRef.current]);
    });

    // Tutorial reward beat: +1 apple / compensation ₽ into real counters, then finish card.
    if (tutorialRewardActiveRef.current) {
      if (isCoin) {
        tutorialRewardCollectRef.current.coin = true;
        const clock =
          loadTutorialCompensationClock() ??
          markTutorialCompensationEnded(Date.now());
        const comp = computeTutorialCompensation({
          capital: clock?.capital ?? 100_000,
          startedAtMs: clock?.startedAtMs,
          endedAtMs: clock?.endedAtMs,
        });
        const amount = comp.amountRub;
        tutorialDemoRewardRef.current.money = amount;
        {
          const cur = stateRef.current;
          const today = new Date().toLocaleDateString("ru-RU");
          commitState({
            ...cur,
            balances: {
              ...cur.balances,
              balance: cur.balances.balance + amount,
              earned: cur.balances.earned + amount,
            },
            history: [
              { date: today, amount, type: "tutorial" as const },
              ...cur.history,
            ].slice(0, 30),
          });
        }
        playCoinIncomeFeedback(amount);
      } else {
        tutorialRewardCollectRef.current.apple = true;
        tutorialDemoRewardRef.current.apples = 1;
        {
          const cur = stateRef.current;
          const nextApples = (cur.game.totalApples ?? 0) + 1;
          setTotalApples(nextApples);
          commitState({
            ...cur,
            game: { ...cur.game, totalApples: nextApples },
          });
        }
        setApplePopupCount(1);
        setShowApplePopup(true);
        const hideApple = setTimeout(() => setShowApplePopup(false), 1200);
        growthTimeoutsRef.current.push(hideApple);
      }
      maybeFinishTutorialRewards();
      return;
    }

    if (isCoin) {
      // Income only — apples were already credited on sun claim.
      claimApplesAndIncome();
    } else {
      const redsInWave = Math.max(0, appleCountRef.current - 1);
      if (applesCreditedThisWaveRef.current < redsInWave) {
        applesCreditedThisWaveRef.current += 1;
        setApplePopupCount(1);
        setShowApplePopup(true);
        setTimeout(() => setShowApplePopup(false), 1200);
      }
      // If all apples now collected (golden was clicked first), hide overlay
      if (next.length === appleCountRef.current) {
        rewardAppleWaveActiveRef.current = false;
        if (appleAutoCollectTimerRef.current) {
          clearTimeout(appleAutoCollectTimerRef.current);
          appleAutoCollectTimerRef.current = null;
        }
        setTimeout(() => {
          setShowApples(false);
          collectedAppleIndicesRef.current = [];
          setCollectedAppleIndices([]);
          setFlyingAppleIndices([]);
        }, 600);
      }
    }
  }

  /** Collect leftover tree apples + Care coin the same way as a click (fly + credit). */
  function autoCollectRemainingTreeRewards() {
    if (
      !warehouseGearCollectedRef.current &&
      warehouseGearAwardRef.current > 0
    ) {
      handleWarehouseGearCollect();
    }
    const total = appleCountRef.current;
    if (total <= 0) return;
    const coinIdx = total - 1;
    const remaining: number[] = [];
    for (let i = 0; i < total; i++) {
      if (!collectedAppleIndicesRef.current.includes(i)) remaining.push(i);
    }
    if (remaining.length === 0) return;
    remaining.sort((a, b) => {
      if (a === coinIdx) return 1;
      if (b === coinIdx) return -1;
      return a - b;
    });
    for (const idx of remaining) {
      handleAppleClick(idx);
    }
  }

  /** One 60s timer from appearance — tutorial and live Care share this. */
  function scheduleTreeRewardAutoCollect() {
    if (appleAutoCollectTimerRef.current) {
      clearTimeout(appleAutoCollectTimerRef.current);
    }
    appleAutoCollectTimerRef.current = setTimeout(() => {
      appleAutoCollectTimerRef.current = null;
      autoCollectRemainingTreeRewards();
    }, TREE_REWARD_AUTO_COLLECT_MS);
  }

  function addTreeGrowthMm(mm: number) {
    const currentMM = game.treeGrowthMM ?? 0;
    const newMM = currentMM + mm;
    commitState({ ...state, game: { ...game, treeGrowthMM: newMM } });
    animateGrowth(displayGrowthMMRef.current, newMM);
  }

  function resetCareUiChrome(opts?: { keepSpentActivities?: boolean }) {
    waterScoreRef.current = 0;
    sunScoreRef.current = 0;
    fertilizerScoreRef.current = 0;
    skillScoreRef.current = 0;
    setWaterResultPct(null);
    setLightResultPct(null);
    setFertilizerResultPct(null);
    setDisplayFillHeights(zeroDisplayFills());
    dispatchCarePhase({ type: "reset" });
    setShowRewards(false);
    clearCareDivergeTimer();
    // Tutorial spent cubes stay muted until dismiss — never flash active.
    if (opts?.keepSpentActivities || tutorialActivitiesExhausted) {
      setShowActivityGhost(true);
    } else {
      setShowActivityGhost(false);
    }
    setFadeActivities(false);
    setCareSyncError(null);
    setPendingActivitySync(null);
    // Never abort a running Care growth spectacle (+N мм).
    if (
      !deferTreeGrowthUntilSpectacleRef.current &&
      !showGrowthAnimRef.current
    ) {
      if (growthIntervalRef.current) {
        clearInterval(growthIntervalRef.current);
        growthIntervalRef.current = null;
      }
      growthTimeoutsRef.current.forEach(clearTimeout);
      growthTimeoutsRef.current = [];
      setShowGrowthAnim(false);
      setShowMmPopup(false);
      setMmPopupAmount(0);
    }
    setShowApples(false);
    collectedAppleIndicesRef.current = [];
    setCollectedAppleIndices([]);
    setFlyingAppleIndices([]);
    clearRewardCollectPulse();
    if (appleAutoCollectTimerRef.current) {
      clearTimeout(appleAutoCollectTimerRef.current);
      appleAutoCollectTimerRef.current = null;
    }
  }

  /**
   * Stop reward presentation (XP / growth / apples / income).
   * Used when leaving Tutorial — must never leave a running Care reward queue.
   */
  function clearCareRewardPresentationState(opts?: {
    keepSpentActivities?: boolean;
    /** Keep level / basket / mm badges after they were revealed in tutorial. */
    keepTutorialFieldChrome?: boolean;
  }) {
    pendingXpRef.current = null;
    setSessionScores(null);
    setCareClicked(false);
    setShowXpPopup(false);
    setShowMmPopup(false);
    setMmPopupAmount(0);
    clearIncomeUiHoldTimers();
    setShowIncomePopup(false);
    setIncomePopupAnchor(null);
    setIncomeUiHold(false);
    setShowApplePopup(false);
    setXpGainAmount(null);
    setLevelUpData(null);
    tutorialRewardActiveRef.current = false;
    tutorialRewardCollectRef.current = { apple: false, coin: false };
    if (!opts?.keepTutorialFieldChrome) {
      setTutorialShowGrowthBadge(false);
      setTutorialShowAppleBadge(false);
      setTutorialShowLevelBadge(false);
    }
    resetCareUiChrome({
      keepSpentActivities: opts?.keepSpentActivities === true,
    });
  }

  async function recoverCareFromServer() {
    try {
      const excessSeqAtStart = readEconomyV2ExcessDebugMutationSeq();
      const data = await api.getState();
      if (!data.exists || !data.game) return;
      const keepLocalExcess =
        excessSeqAtStart !== readEconomyV2ExcessDebugMutationSeq();
      const nextExcess = keepLocalExcess
        ? stateRef.current.game.v2Excess
        : normalizeV2Excess(data.game.v2Excess);
      // v3 exclusive: apply v3Roots + excess (Metelka). Skip v2Care / v1 session.
      if (
        isEconomyV3GameCycleEnabled(data.game.v3Roots) ||
        isEconomyV3GameCycleEnabled(stateRef.current.game.v3Roots)
      ) {
        const next: UserState = {
          ...stateRef.current,
          game: {
            ...stateRef.current.game,
            appleProgress: reconcilePolledAppleProgress({
              serverProgress: data.game.appleProgress,
              localProgress: stateRef.current.game.appleProgress,
              holdProgress: appleProgressHoldRef.current?.value,
              holdUntilMs: appleProgressHoldRef.current?.untilMs,
            }),
            v2Care: emptyV2CareState(),
            v2Roots: emptyV2RootsState(),
            v2EnergySeconds: 0,
            v2EnergyAnchorAt: null,
            v2Excess: nextExcess,
          },
        };
        syncDisplayedAppleProgress(next.game.appleProgress);
        commitState(applyEconomyV3FromServerGame(next, data.game));
        return;
      }
      let next = applyV2CareSnapshotToState(
        stateRef.current,
        data.game.v2Care,
        data.game.v2EnergySeconds,
      );
      next = {
        ...next,
        game: {
          ...next.game,
          v2EnergySeconds: data.game.v2EnergySeconds ?? next.game.v2EnergySeconds,
          v2Roots: normalizeV2Roots(data.game.v2Roots),
          v2Excess: nextExcess,
        },
      };
      commitState(applyEconomyV3FromServerGame(next, data.game));
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[care recover]", err);
    }
  }

  /** Sync root mask / timer after Care settle without resetting local UI chrome. */
  async function syncRootsFromServer() {
    try {
      const excessSeqAtStart = readEconomyV2ExcessDebugMutationSeq();
      let data = await api.getState();
      if (!data.exists || !data.game) return;
      // Client may have tutorialDone=true while server still has tutorial_done=false
      // (POST /tutorial/complete used to fail on bigint/timestamp $2). Retry once.
      if (
        !tutorialCompleteHealRef.current &&
        tutorialDone &&
        data.game.tutorialDone === false &&
        isEconomyV3GameCycleEnabled(data.game.v3Roots)
      ) {
        tutorialCompleteHealRef.current = true;
        try {
          const storedWait = loadTutorialWaitClock();
          const compensationClock = loadTutorialCompensationClock();
          await api.tutorialComplete({
            generationAnchorAt: resolveTutorialGenerationAnchorAt({
              startedAtMs:
                tutorialWaitStartedAtRef.current ?? storedWait?.startedAtMs,
              waitDeadlineMs:
                tutorialWaitDeadlineMsRef.current ?? storedWait?.deadlineMs,
            }),
            compensationStartedAt: compensationClock?.startedAtMs,
            compensationEndedAt: compensationClock?.endedAtMs,
          });
          clearTutorialWaitClock();
          clearTutorialCompensationClock();
          data = await api.getState();
          // Unlock «Пройти обучение» pending claim after heal.
          checkPendingAchievements();
        } catch (err) {
          if (import.meta.env.DEV) {
            console.warn("[v3 timer] tutorialComplete heal failed", err);
          }
        }
      }
      if (!data.exists || !data.game) return;
      const serverGame = data.game;
      // Debug reset/add won the race: keep local excess, still refresh v3 roots.
      const keepLocalExcess =
        excessSeqAtStart !== readEconomyV2ExcessDebugMutationSeq();
      const nextExcess = keepLocalExcess
        ? stateRef.current.game.v2Excess
        : normalizeV2Excess(serverGame.v2Excess);
      if (
        isEconomyV3GameCycleEnabled(serverGame.v3Roots) ||
        isEconomyV3GameCycleEnabled(stateRef.current.game.v3Roots)
      ) {
        const local = stateRef.current;
        // Never let a stale poll replace tutorial collectibles with zeros.
        // While the growth spectacle is queued, keep local mm — claim already
        // wrote tree_growth_mm on the server and must not jump the badge.
        const freezeMm =
          deferTreeGrowthUntilSpectacleRef.current ||
          showGrowthAnimRef.current;
        const syncedMm = freezeMm
          ? Number(local.game.treeGrowthMM) || 0
          : Math.max(
              Number(serverGame.treeGrowthMM) || 0,
              Number(local.game.treeGrowthMM) || 0,
            );
        // Mid reward-wave: keep basket at locally collected apples — claimAll may
        // already have persisted undragged reds on the server.
        const syncedApples = rewardAppleWaveActiveRef.current
          ? Math.max(0, Number(local.game.totalApples) || 0)
          : Math.max(
              Number(serverGame.totalApples) || 0,
              Number(local.game.totalApples) || 0,
            );
        const localEarned = Number(local.balances.earned) || 0;
        const syncedEarned = reconcileMoneyAgainstTutorialRubleFloor(
          Number(data.balances?.earned) || 0,
          localEarned,
        );
        const earnedSnap = Math.max(0, localEarned - syncedEarned);
        const syncedBalance = Math.max(
          Number(data.balances?.balance) || 0,
          (Number(local.balances.balance) || 0) - earnedSnap,
        );
        const next: UserState = {
          ...local,
          balances: {
            ...local.balances,
            ...(data.balances
              ? {
                  balance: syncedBalance,
                  earned: syncedEarned,
                }
              : {}),
          },
          game: {
            ...local.game,
            tutorialDone:
              serverGame.tutorialDone !== false ? true : tutorialDone,
            treeGrowthMM: syncedMm,
            treeGrowthRemainder: serverGame.treeGrowthRemainder ?? 0,
            treeStage: serverGame.treeStage ?? local.game.treeStage,
            appleProgress: reconcilePolledAppleProgress({
              serverProgress: serverGame.appleProgress,
              localProgress: local.game.appleProgress,
              holdProgress: appleProgressHoldRef.current?.value,
              holdUntilMs: appleProgressHoldRef.current?.untilMs,
            }),
            totalApples: syncedApples,
            purchasedItems: Array.isArray(serverGame.purchasedItems)
              ? serverGame.purchasedItems
              : local.game.purchasedItems,
            playerXP: serverGame.playerXP ?? 0,
            playerLevel: serverGame.playerLevel ?? 1,
            v2Care: emptyV2CareState(),
            v2Roots: emptyV2RootsState(),
            v2EnergySeconds: 0,
            v2EnergyAnchorAt: null,
            v2Excess: nextExcess,
          },
        };
        if (serverGame.tutorialDone !== false) {
          setTutorialDone(true);
          setTotalApples(next.game.totalApples ?? 0);
          syncDisplayedAppleProgress(next.game.appleProgress);
          if (
            !deferTreeGrowthUntilSpectacleRef.current &&
            !showGrowthAnimRef.current
          ) {
            displayGrowthMMRef.current = next.game.treeGrowthMM ?? 0;
            setDisplayGrowthMM(next.game.treeGrowthMM ?? 0);
          }
        }
        let synced = applyEconomyV3FromServerGame(next, serverGame);
        // During staged tutorial fill, keep fuller local root cells so a poll
        // cannot snap water/sun/fertilizer back to empty mid-sequence.
        if (
          !tutorialDoneRef.current &&
          local.game.v3Roots &&
          synced.game.v3Roots
        ) {
          synced = applyEconomyV3RootsToState(
            synced,
            mergeTutorialRootsPreserveFill(
              local.game.v3Roots,
              synced.game.v3Roots,
            ),
          );
        }
        // Poll must not re-apply tutorial Care checkmarks and hide "0 с".
        if (
          (serverGame.tutorialDone !== false || tutorialDone) &&
          shouldClearStaleV3CareUiAfterTutorial(synced.game.v3Roots)
        ) {
          synced = applyEconomyV3RootsToState(
            synced,
            clearV3CareUiAfterTutorial(synced.game.v3Roots),
          );
        }
        commitState(synced);
        return;
      }
      if (!ENABLE_ECONOMY_V2_ROOT_COLLECTION) return;
      let next: UserState = {
        ...stateRef.current,
        game: {
          ...stateRef.current.game,
          v2EnergySeconds:
            serverGame.v2EnergySeconds ?? stateRef.current.game.v2EnergySeconds,
          v2Roots: normalizeV2Roots(serverGame.v2Roots),
          v2Excess: nextExcess,
        },
      };
      commitState(applyEconomyV3FromServerGame(next, serverGame));
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[roots sync]", err);
    }
  }

  async function finishV2CareOnce(cycleId: string | null | undefined) {
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return;
    if (!ENABLE_ECONOMY_V2_CARE || !cycleId) return;
    if (v2CareFinishedCycleRef.current === cycleId) return;
    if (v2CareFinishInFlightRef.current) return;
    v2CareFinishInFlightRef.current = true;
    try {
      const result = await api.finishV2Care(cycleId);
      v2CareFinishedCycleRef.current = cycleId;
      commitState(
        applyV2CareFinishToState(stateRef.current, result.energySeconds),
      );
    } catch (err: any) {
      // Inactive cycle after success is fine (idempotent enough for UI).
      if (err?.status === 409) {
        v2CareFinishedCycleRef.current = cycleId;
        commitState(
          applyV2CareFinishToState(
            stateRef.current,
            Number(stateRef.current.game.v2EnergySeconds) || 0,
          ),
        );
        return;
      }
      setCareSyncError(careErrorMessage(err));
      await recoverCareFromServer();
      throw err;
    } finally {
      v2CareFinishInFlightRef.current = false;
    }
  }

  /**
   * Start excess Metelka session — POST /api/game/v2/excess/start.
   * Does not touch Care activities or energy spend.
   */
  async function handleStartMetelka() {
    if (!tutorialDone) return;
    if (actionLoading) return;
    if (metelkaReserveSecondsRef.current < 5) return;
    const excess = stateRef.current.game.v2Excess;
    const v3Roots = stateRef.current.game.v3Roots;
    if (!shouldShowMetelkaCard(excess, v3Roots)) return;
    if (v3CareBlocksMetelka(v3Roots)) return;
    if (excess?.session?.active) return;
    setActionLoading(true);
    try {
      const res = await api.startEconomyV2ExcessSession();
      commitState(
        applyEconomyV2ExcessDebugToState(stateRef.current, {
          v2Excess: normalizeV2Excess(res.excess),
        }),
      );
    } catch (err: any) {
      const code = err?.code != null ? String(err.code) : "";
      if (
        code === "excess_not_available" ||
        code === "excess_session_already_active"
      ) {
        try {
          const data = await api.getState();
          if (data.game?.v2Excess) {
            let next = applyEconomyV2ExcessDebugToState(stateRef.current, {
              v2Excess: normalizeV2Excess(data.game.v2Excess),
            });
            commitState(applyEconomyV3FromServerGame(next, data.game));
          }
        } catch {
          // keep previous display
        }
      }
    } finally {
      setActionLoading(false);
    }
  }

  /**
   * Economy v3 Care start — only /v3/care/start-activity.
   * Does not call v2 Care / session start or spend v2 energy.
   */
  async function handleStartV3CareActivity(activity: EconomyV3RootKind) {
    const liveTutorial =
      !tutorialDone &&
      useV3 &&
      isV3TutorialLiveCareStep(tutorialStep);
    if (!tutorialDone && !liveTutorial) return;
    if (v3CareBusy || actionLoading || activeMinigame) return;
    const snap = stateRef.current.game.v3Roots;
    const excessSnap = stateRef.current.game.v2Excess;
    if (!snap || snap.enabled !== true) return;
    if (careBlockedByMetelka({ excess: excessSnap, v3Roots: snap })) {
      // UI: Care buttons hidden + gray roots; no hint status text.
      return;
    }
    if (
      !canStartV3CareActivity({
        activity,
        v3Roots: snap,
        excess: excessSnap,
        busy: v3CareBusy || actionLoading,
        tutorialDone,
        warehouseApples: parseWarehousePublic(stateRef.current.game.warehouse)
          .apples,
      })
    ) {
      return;
    }
    const presetSeconds = resolveV3CareStartPresetSeconds(activity, snap);
    if (presetSeconds == null) return;

    setV3CareBusy(true);
    setCareSyncError(null);
    setV3PendingFinish(null);
    setV3PendingAck(null);
    try {
      const started = await api.startV3CareActivity(activity, presetSeconds);
      commitState(
        applyEconomyV3RootsToState(
          stateRef.current,
          started.v3Roots,
        ),
      );
      const serverPreset =
        started.v3Roots?.careSession?.presetSeconds ??
        started.presetSeconds ??
        presetSeconds;
      setActiveMinigame(activity);
      // Duration comes from server session after apply (minigame reads careSession).
      void serverPreset;
    } catch (err) {
      const friendly = formatV3CareError(err);
      setCareSyncError(friendly);
      // Do not open minigame; reserves stay as before (no local spend).
    } finally {
      setV3CareBusy(false);
    }
  }

  async function finishV3CareActivityWithSkill(
    activity: EconomyV3RootKind,
    skill: number,
    scoreForFill: number,
    count: number = 0,
  ): Promise<boolean> {
    const itemCount =
      typeof count === "number" && Number.isFinite(count) && count >= 0
        ? Math.round(count)
        : 0;
    setV3CareBusy(true);
    try {
      const finished = await api.finishV3CareActivity(
        activity,
        skill,
        itemCount,
      );
      const cur = stateRef.current;
      let next: UserState = applyEconomyV3RootsToState(cur, finished.v3Roots);
      // Income is pending until coin claimAll — do not bump balance / history here.
      // Water / fertilizer XP + object anim wait for the shovel «Уход».
      if (
        typeof finished.pendingBaseReward === "number" ||
        typeof finished.pendingBonusReward === "number"
      ) {
        next = {
          ...next,
          game: {
            ...next.game,
            pendingBaseReward:
              typeof finished.pendingBaseReward === "number"
                ? finished.pendingBaseReward
                : next.game.pendingBaseReward ?? 0,
            pendingBonusReward:
              typeof finished.pendingBonusReward === "number"
                ? finished.pendingBonusReward
                : next.game.pendingBonusReward ?? 0,
          },
        };
      }
      const prevGearProgress = parseWarehousePublic(cur.game.warehouse).gearProgress;
      if (finished.warehouse) {
        next = applyWarehouseToState(next, finished.warehouse);
        if (activity === "fertilizer") {
          // Server already stored Gear Progress; paint the fill only after collect.
          gearProgressHoldRef.current = true;
        }
      }
      if (finished.factory) {
        next = applyFactoryToState(next, finished.factory);
      }
      if (activity === "water") {
        const juiceWhole = Math.max(0, Math.floor(Number(finished.juiceAwarded) || 0));
        if (juiceWhole > 0) {
          setJuiceGainPopup(juiceWhole);
          window.setTimeout(() => setJuiceGainPopup(0), 1600);
        }
        if ((Number(finished.juiceProgressAwarded) || 0) > 0) {
          setJuiceProgressPulse(true);
          window.setTimeout(() => setJuiceProgressPulse(false), 1600);
        }
      }
      commitState(next);
      setV3PendingFinish(null);
      if (activity === "water" || activity === "fertilizer") {
        productionPayoutRef.current = {
          xp: Math.max(0, Math.floor(Number(finished.xp) || 0)),
          base: Math.max(0, Number(finished.income?.base) || 0),
          bonus: Math.max(0, Number(finished.income?.bonus) || 0),
          playerXp: Math.max(0, Math.floor(Number(finished.playerXp) || 0)),
          playerLevel: Math.max(1, Math.floor(Number(finished.playerLevel) || 1)),
          gearAward:
            activity === "fertilizer"
              ? parseWarehouseGearAward(finished.gearProgressAwarded) ||
                inferWarehouseGearAward({
                  prevProgress: prevGearProgress,
                  nextProgress: finished.warehouse?.gearProgress,
                  wholeGears: finished.gearsAwarded,
                })
              : 0,
        };
      } else {
        productionPayoutRef.current = null;
      }
      const pct = activityResultFillPercent(scoreForFill);
      lastCompletedActivityRef.current = activity;
      if (activity === "water") setWaterResultPct(pct);
      if (activity === "sun") setLightResultPct(pct);
      if (activity === "fertilizer") setFertilizerResultPct(pct);
      setDisplayFillHeights((d) => ({ ...d, [activity]: 0 }));
      fillRevealCancelRef.current?.();
      fillRevealCancelRef.current = scheduleFillHeightReveal(() => {
        setDisplayFillHeights((d) => ({ ...d, [activity]: pct }));
        fillRevealCancelRef.current = null;
      });
      setV3PendingAck(activity);
      // Fallback if CSS height transition does not fire (reduced motion).
      if (shouldAutoAckV3CareActivity(activity, tutorialDoneRef.current)) {
        window.setTimeout(() => {
          void acknowledgeV3CareActivityOnce(activity);
        }, 1000);
      }
      return true;
    } catch (err) {
      const friendly = formatV3CareError(err);
      setCareSyncError(friendly);
      setV3PendingFinish({
        activity,
        skill,
        score: scoreForFill,
        count: itemCount,
      });
      // Do not keep a completed local fill / do not acknowledge.
      if (activity === "water") setWaterResultPct(null);
      if (activity === "sun") setLightResultPct(null);
      if (activity === "fertilizer") setFertilizerResultPct(null);
      setDisplayFillHeights((d) => ({ ...d, [activity]: 0 }));
      setV3PendingAck(null);
      return false;
    } finally {
      setV3CareBusy(false);
    }
  }

  async function acknowledgeV3CareActivityOnce(activity: EconomyV3RootKind) {
    if (v3AckInFlightRef.current) return;
    const session = stateRef.current.game.v3Roots?.careSession;
    if (session?.status !== "completed" || session.activity !== activity) {
      // Already acknowledged (session cleared) or mismatched.
      if (session?.status == null || session?.activity == null) {
        setV3PendingAck(null);
      }
      // Let the recovery effect re-arm after a wiped/stale local snapshot.
      v3RecoveredSessionRef.current = null;
      return;
    }
    v3AckInFlightRef.current = true;
    setV3CareBusy(true);
    try {
      const ack = await api.acknowledgeV3CareActivity(activity);
      commitState(
        applyEconomyV3RootsToState(stateRef.current, ack.v3Roots),
      );
      setV3PendingAck(null);
      // Sun: shovel «Уход» (skip trio converge). Water/fertilizer: XP +
      // object anim only after this shovel press — even if the cycle shovel
      // is already ready.
      if (
        tutorialDone &&
        (activity === "water" || activity === "fertilizer")
      ) {
        handleGoToProductionRewards();
      }
      if (shouldShowV3CareShovel(ack.v3Roots)) {
        if (!tutorialDone && useV3) {
          setTutorialStep("complete");
          setShowTutorialCompletionCard(true);
        }
      } else if (!tutorialDone && useV3) {
        // Free order: next step from completed set, not last activity kind.
        const next = nextV3TutorialStepFromCompletedActivities(
          getV3CareActivitiesCompleted(ack.v3Roots),
        );
        setTutorialStep(next);
        if (next === "complete") {
          setShowTutorialCompletionCard(true);
        }
      }
    } catch (err) {
      const friendly = formatV3CareError(err);
      setCareSyncError(friendly);
      // Keep pending ack — do not start next activity until sync succeeds.
      setV3PendingAck(activity);
    } finally {
      v3AckInFlightRef.current = false;
      setV3CareBusy(false);
    }
  }

  /**
   * F5 / recovery: keep filled activities visible, then enter «Уход».
   * F5 / recovery only — unused on the live v3 sun-as-shovel path.
   */
  function beginV3CareTrioConverge() {
    // Arm before all_done so the v3Roots recovery effect cannot steal with restore_shovel.
    v3LiveConvergeRef.current = true;
    // Third fill already played on the activity card — skip replaying 0→target.
    skipCareFillAnimationRef.current = true;
    // Compensation ends at gold-flask start (wait sync), not shovel.
    // Fallback only if wait never fired (endedAt still null).
    if (!tutorialDoneRef.current) {
      const clock = loadTutorialCompensationClock();
      if (clock != null && clock.endedAtMs == null) {
        markTutorialCompensationEnded(Date.now());
      }
    }
    hydrateCareResultFillsFromV3Cycle(stateRef.current.game.v3Roots);
    dispatchCarePhase({ type: "all_done" });
  }

  /** F5 / recovery only — server already ready/finished; skip converge. */
  function enterV3CareShovelUi() {
    skipCareFillAnimationRef.current = true;
    if (!tutorialDoneRef.current) {
      const clock = loadTutorialCompensationClock();
      if (clock != null && clock.endedAtMs == null) {
        markTutorialCompensationEnded(Date.now());
      }
    }
    hydrateCareResultFillsFromV3Cycle(stateRef.current.game.v3Roots);
    dispatchCarePhase({ type: "restore_shovel" });
  }

  /** Restore «Уход» quality fill from cycle skills when local pcts were cleared. */
  function hydrateCareResultFillsFromV3Cycle(
    v3Roots: typeof game.v3Roots | null | undefined,
  ) {
    const acts = v3Roots?.careCycle?.activities;
    if (!acts) return;
    const w = activityFillPercentFromV3Skill(acts.water?.skill);
    const s = activityFillPercentFromV3Skill(acts.sun?.skill);
    const f = activityFillPercentFromV3Skill(acts.fertilizer?.skill);
    if (w != null) {
      waterScoreRef.current = w;
      setWaterResultPct((prev) => mergeActivityFillPercent(prev, w));
    }
    if (s != null) {
      sunScoreRef.current = s;
      setLightResultPct((prev) => mergeActivityFillPercent(prev, s));
    }
    if (f != null) {
      fertilizerScoreRef.current = f;
      setFertilizerResultPct((prev) => mergeActivityFillPercent(prev, f));
    }
    setDisplayFillHeights((d) => ({
      water: w ?? d.water,
      sun: s ?? d.sun,
      fertilizer: f ?? d.fertilizer,
    }));
    const avg = v3Roots?.careCycle?.averageSkill;
    if (
      w == null &&
      s == null &&
      f == null &&
      avg != null &&
      Number.isFinite(avg)
    ) {
      skillScoreRef.current = activityResultFillPercent(avg * 100);
    } else if (w != null || s != null || f != null) {
      skillScoreRef.current = careShovelFillPercent(w, s, f);
    }
  }

  function applyV3RewardPreviewToUi(v3Roots: NonNullable<typeof game.v3Roots>) {
    // Only after finish-cycle (finished + available). Never invent a zero line
    // from ready/in_progress or unavailable preview.
    if (!shouldShowV3RewardPreview(v3Roots)) {
      return;
    }
    const scores = sessionScoresFromV3RewardPreview(
      v3Roots.careCycle?.rewardPreview,
      v3Roots.careCycle,
    );
    if (!scores) {
      return;
    }
    setSessionScores(scores);
  }

  async function finishV3CareCycleOnce(): Promise<"ok" | "conflict" | "error"> {
    if (v3FinishCycleInFlightRef.current || v3ClaimCycleInFlightRef.current) {
      return "error";
    }
    const snap = stateRef.current.game.v3Roots;
    if (!shouldShowV3CareShovel(snap)) return "error";
    v3FinishCycleInFlightRef.current = true;
    setV3CareBusy(true);
    try {
      const finished = await api.finishV3CareCycle();
      const normalized =
        normalizeEconomyV3RootsSnapshot(finished.v3Roots) ?? finished.v3Roots;
      commitState(
        applyEconomyV3RootsToState(stateRef.current, normalized),
      );
      // Preview status is applied by recovery / claim-retry paths only.
      // Happy path continues to claim in the same shovel gesture (no zero flash).
      return "ok";
    } catch (err) {
      setCareClicked(false);
      if (isV3CareStateConflict(err)) {
        // Stale cycle snapshot — refresh quietly; shovel click retries.
        setCareSyncError(null);
        await recoverCareFromServer();
        return "conflict";
      }
      setCareSyncError(formatV3CareError(err));
      return "error";
    } finally {
      v3FinishCycleInFlightRef.current = false;
      setV3CareBusy(false);
    }
  }

  /**
   * Clear finished Care cycle on the server.
   * @param opts.skipUiExit — keep post-care chrome so {@link handleGoToRewards}
   *   can run the existing XP → growth → apples → income queue. UI exits later
   *   via shouldExitPostCareUi after claimAll.
   */
  async function acknowledgeV3CareCycleOnce(opts?: {
    skipUiExit?: boolean;
  }): Promise<boolean> {
    if (v3AckCycleInFlightRef.current) return false;
    if (!shouldAcknowledgeV3CareCycle(stateRef.current.game.v3Roots)) return false;
    v3AckCycleInFlightRef.current = true;
    setV3CareBusy(true);
    try {
      const ack = await api.acknowledgeV3CareCycle();
      const normalized =
        normalizeEconomyV3RootsSnapshot(ack.v3Roots) ?? ack.v3Roots;
      commitState(
        applyEconomyV3RootsToState(stateRef.current, normalized),
      );
      if (opts?.skipUiExit) {
        // Keep sessionScores / fills for handleGoToRewards apple-count & timers.
        if (!tutorialDone && useV3) {
          setTutorialStep("complete");
        }
        return true;
      }
      setSessionScores(null);
      setWaterResultPct(null);
      setLightResultPct(null);
      setFertilizerResultPct(null);
      setDisplayFillHeights(zeroDisplayFills());
      exitPostCareUiForNextCycle();
      if (!tutorialDone && useV3) {
        setTutorialStep("complete");
        setShowTutorialCompletionCard(true);
        setCareClicked(false);
      }
      return true;
    } catch (err) {
      const friendly = formatV3CareError(err);
      setCareSyncError(friendly);
      setCareClicked(false);
      return false;
    } finally {
      v3AckCycleInFlightRef.current = false;
      setV3CareBusy(false);
    }
  }

  /**
   * Claim cycle → server awards → existing handleGoToRewards animation queue.
   * Pending income uses the chest / apple-coin path (claimAll); no new animations.
   */
  async function claimV3CareCycleOnce(): Promise<"ok" | "conflict" | "error"> {
    // In-flight refs only — do not gate on React `v3CareBusy` (stale after finish→claim chain).
    if (v3ClaimCycleInFlightRef.current || v3FinishCycleInFlightRef.current) {
      return "error";
    }
    const snap = stateRef.current.game.v3Roots;
    if (!shouldShowV3RewardPreview(snap)) return "error";
    v3ClaimCycleInFlightRef.current = true;
    setV3CareBusy(true);
    try {
      const claimed = await api.claimV3CareCycle();
      // Freeze badge immediately — claim already wrote tree_growth_mm on server.
      deferTreeGrowthUntilSpectacleRef.current = true;
      const cur = stateRef.current;
      const currentMm = Math.max(
        0,
        Math.floor(Number(cur.game.treeGrowthMM) || 0),
      );
      const cycleForMm = pickV3CareCycleForGrowth(
        snap?.careCycle,
        claimed.v3Roots?.careCycle,
      );
      const mmDelta = resolveV3CareGrowthMmDelta({
        claimTreeGrowth: claimed.treeGrowth,
        claimTreeGrowthMm: claimed.treeGrowthMm,
        currentTreeGrowthMm: currentMm,
        cycle: cycleForMm,
        fillPercents: {
          water: waterResultPct ?? waterScoreRef.current,
          sun: lightResultPct ?? sunScoreRef.current,
          fertilizer: fertilizerResultPct ?? fertilizerScoreRef.current,
        },
      });
      const sunJournal =
        snap?.careCycle?.activities?.sun ??
        claimed.v3Roots?.careCycle?.activities?.sun;
      const nextAppleProgress = resolveClaimAppleProgress({
        claimedProgress: claimed.appleProgress,
        T: sunJournal?.presetSeconds ?? 5,
        skill: sunJournal?.skill ?? 0,
        stage: claimed.treeStage ?? cur.game.treeStage ?? 1,
        currentProgress: cur.game.appleProgress ?? 0,
      });
      const appleSprites = resolveCareAppleSpriteCount({
        wholeApples: claimed.apples,
        progressBefore: cur.game.appleProgress ?? 0,
        progressAfter: nextAppleProgress,
      });
      const scores = sessionScoresFromV3Claim(
        { ...claimed, apples: appleSprites },
        cycleForMm,
        currentMm,
      );
      const scoresForQueue = { ...scores, mm: mmDelta };
      setSessionScores(scoresForQueue);
      const prevLevel = cur.game.playerLevel ?? 1;
      const growthMM = currentMm + mmDelta;
      const growthRem =
        claimed.treeGrowthRemainder != null &&
        Number.isFinite(Number(claimed.treeGrowthRemainder))
          ? Math.max(0, Number(claimed.treeGrowthRemainder))
          : (cur.game.treeGrowthRemainder ?? 0);
      pendingCareGrowthRef.current = {
        fromMm: currentMm,
        delta: mmDelta,
        toMm: growthMM,
        remainder: growthRem,
      };
      const normalized =
        normalizeEconomyV3RootsSnapshot(claimed.v3Roots) ?? claimed.v3Roots;
      // Defer treeGrowthMM until the +N мм spectacle so the badge
      // does not jump during XP / together with apples.
      setTotalApples(claimed.totalApples);
      persistAppleProgress(nextAppleProgress);
      appleProgressHoldRef.current =
        nextAppleProgress > 0
          ? { value: nextAppleProgress, untilMs: Date.now() + 15_000 }
          : null;
      if (appleSprites > 0) {
        appleProgressUiHoldRef.current = true;
      } else {
        appleProgressUiHoldRef.current = false;
        setAppleProgress(displayAppleProgressPercent(nextAppleProgress));
        if (nextAppleProgress > 0) {
          setAppleProgressPulse(true);
          window.setTimeout(() => setAppleProgressPulse(false), 1600);
        }
      }
      commitState(
        applyEconomyV3RootsToState(
          {
            ...cur,
            game: {
              ...cur.game,
              playerXP: claimed.playerXp,
              playerLevel: claimed.playerLevel,
              pendingBaseReward: claimed.pendingBaseReward,
              pendingBonusReward: claimed.pendingBonusReward,
              totalApples: claimed.totalApples,
              appleProgress: nextAppleProgress,
              treeStage: claimed.treeStage ?? cur.game.treeStage,
              warehouse: claimed.warehouse
                ? parseWarehousePublic(claimed.warehouse)
                : cur.game.warehouse,
            },
          },
          normalized,
        ),
      );

      // Tutorial Care claim: ack, then XP flash (claimed skill XP) → growth →
      // +1мм → apple+coin. No claimAll; finish card after both collectables.
      if (!tutorialDone) {
        await acknowledgeV3CareCycleOnce({ skipUiExit: true });
        const curAfter = stateRef.current;
        // Keep pending income clear; +1 мм is applied in handleTutorialCareRewards.
        commitState({
          ...curAfter,
          game: {
            ...curAfter.game,
            pendingBaseReward: 0,
            pendingBonusReward: 0,
          },
        });
        pendingXpRef.current = null;
        pendingCareGrowthRef.current = null;
        deferTreeGrowthUntilSpectacleRef.current = false;
        setCareSyncError(null);
        if (useV3) {
          setTutorialStep("complete");
          handleTutorialCareRewards(scoresForQueue, {
            levelUp: claimed.playerLevel > prevLevel,
            newLevel: claimed.playerLevel,
          });
        } else {
          handleTutorialFinish();
        }
        return "ok"; // claim applied even if ack failed (retry via shovel ack path)
      }

      // Feed the legacy reward queue (same as v1/v2 shovel → handleGoToRewards).
      // newMM is the server absolute after Growth_mm award (not 1₽→1мм).
      pendingXpRef.current = {
        xpGained: scoresForQueue.xp,
        playerXpAbsolute: claimed.playerXp,
        newLevel: claimed.playerLevel,
        levelUp: claimed.playerLevel > prevLevel,
        newMM: growthMM,
        newRemainder: growthRem,
      };

      // Clear cycle journal first (keep care_button chrome for the animation queue).
      // Do not gate rewards on ack — a failed ack previously skipped the whole
      // XP → growth → apples → income-coin spectacle.
      await acknowledgeV3CareCycleOnce({ skipUiExit: true });

      // Existing project sequence: XP → mm → apples → income coin.
      // Runs after ack settles so pending income stays intact for the capital coin.
      handleGoToRewards(scoresForQueue);
      setCareSyncError(null);
      return "ok";
    } catch (err) {
      setCareClicked(false);
      deferTreeGrowthUntilSpectacleRef.current = false;
      pendingCareGrowthRef.current = null;
      if (isV3CareStateConflict(err)) {
        setCareSyncError(null);
        await recoverCareFromServer();
        return "conflict";
      }
      setCareSyncError(formatV3CareError(err));
      return "error";
    } finally {
      v3ClaimCycleInFlightRef.current = false;
      setV3CareBusy(false);
    }
  }

  /**
   * Shovel «Уход» for Economy v3 Care cycle.
   * One press after the trio: finish-cycle → claim-cycle → acknowledge-cycle.
   * Retry path: if already finished, claim; if already claimed, acknowledge.
   * State conflicts refresh once and continue — no blocking toast.
   */
  async function handleV3CareShovelClick() {
    const snapNow = stateRef.current.game.v3Roots;
    const liveTutorial =
      !tutorialDone &&
      useV3 &&
      (tutorialStep === "complete" ||
        showCareButton ||
        resolveV3CareShovelAction(snapNow) !== "none");
    if ((!tutorialDone && !liveTutorial) || careClicked) return;
    if (
      v3FinishCycleInFlightRef.current ||
      v3ClaimCycleInFlightRef.current ||
      v3AckCycleInFlightRef.current
    ) {
      return;
    }
    if (careShovelAutoPressTimerRef.current) {
      clearTimeout(careShovelAutoPressTimerRef.current);
      careShovelAutoPressTimerRef.current = null;
    }
    setCareSyncError(null);

    const run = async (retried: boolean): Promise<void> => {
      const snap = stateRef.current.game.v3Roots;
      if (!snap || snap.enabled !== true) return;
      const action = resolveV3CareShovelAction(snap);

      if (action === "none") {
        if (!retried) {
          await recoverCareFromServer();
          await run(true);
          return;
        }
        // Stale shovel after debug clear / desync — return to activity row.
        dispatchCarePhase({ type: "reset" });
        setWaterResultPct(null);
        setLightResultPct(null);
        setFertilizerResultPct(null);
        setDisplayFillHeights(zeroDisplayFills());
        setCareSyncError(
          "Цикл ухода не готов. Соберите энергию и пройдите активности снова.",
        );
        return;
      }

      if (action === "finish-cycle") {
        const finished = await finishV3CareCycleOnce();
        if (finished === "conflict" && !retried) {
          await run(true);
          return;
        }
        if (finished !== "ok") return;
        const after = stateRef.current.game.v3Roots;
        if (shouldShowV3RewardPreview(after)) {
          const claimed = await claimV3CareCycleOnce();
          if (claimed === "conflict" && !retried) {
            await run(true);
            return;
          }
          if (claimed !== "ok") {
            const retrySnap = stateRef.current.game.v3Roots;
            if (retrySnap) applyV3RewardPreviewToUi(retrySnap);
          }
        } else if (!retried) {
          // Finish ok but preview not ready yet — refresh and continue to claim.
          await recoverCareFromServer();
          await run(true);
        }
        return;
      }
      if (action === "claim-cycle") {
        const claimed = await claimV3CareCycleOnce();
        if (claimed === "conflict" && !retried) await run(true);
        return;
      }
      if (action === "acknowledge-cycle") {
        await acknowledgeV3CareCycleOnce();
      }
    };

    await run(false);
  }

  pressCareShovelRef.current = () => {
    if (careClicked || merging || careDiverging) return;
    if (useV3) {
      const roots = stateRef.current.game.v3Roots;
      const done = tutorialDoneRef.current;
      if (shouldRenderV3ActivityAsShovel("water", roots, done)) {
        void acknowledgeV3CareActivityOnce("water");
        return;
      }
      if (shouldRenderV3ActivityAsShovel("fertilizer", roots, done)) {
        void acknowledgeV3CareActivityOnce("fertilizer");
        return;
      }
      if (shouldRenderMetelkaAsShovel(stateRef.current.game.metelkaPendingReward)) {
        confirmMetelkaShovel();
        return;
      }
      void handleV3CareShovelClick();
      return;
    }
    if (!tutorialDone && tutorialStep === "complete") {
      handleTutorialFinish();
      return;
    }
    handleGoToRewards();
  };

  // Same 60s auto-press pattern as apple/coin collect: if «Уход» stays up, press it.
  useEffect(() => {
    const shovelUp =
      showCareShovelUi ||
      (useV3 &&
        (shouldRenderV3SunAsShovel(game.v3Roots) ||
          shouldRenderV3ActivityAsShovel("water", game.v3Roots, tutorialDone) ||
          shouldRenderV3ActivityAsShovel(
            "fertilizer",
            game.v3Roots,
            tutorialDone,
          ) ||
          metelkaAsShovel));
    if (!shovelUp || careClicked || merging || careDiverging) {
      if (careShovelAutoPressTimerRef.current) {
        clearTimeout(careShovelAutoPressTimerRef.current);
        careShovelAutoPressTimerRef.current = null;
      }
      return;
    }
    if (careShovelAutoPressTimerRef.current) {
      clearTimeout(careShovelAutoPressTimerRef.current);
    }
    careShovelAutoPressTimerRef.current = setTimeout(() => {
      careShovelAutoPressTimerRef.current = null;
      pressCareShovelRef.current();
    }, CARE_SHOVEL_AUTO_PRESS_MS);
    return () => {
      if (careShovelAutoPressTimerRef.current) {
        clearTimeout(careShovelAutoPressTimerRef.current);
        careShovelAutoPressTimerRef.current = null;
      }
    };
  }, [
    showCareShovelUi,
    careClicked,
    merging,
    careDiverging,
    useV3,
    game.v3Roots,
    tutorialDone,
    metelkaAsShovel,
  ]);

  /**
   * Economy v2 Care start — only /v2/care/start. No session/start bridge.
   */
  async function handleStartV2Care(openMinigame?: "water" | "sun" | "fertilizer") {
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return;
    if (!tutorialDone) return;
    if (actionLoading || v2CareActive || showCompletionStage || showRewards) return;
    const pendingBaseNow = stateRef.current.game.pendingBaseReward ?? 0;
    const pendingBonusNow = stateRef.current.game.pendingBonusReward ?? 0;
    if (pendingBaseNow > 0 || pendingBonusNow > 0) {
      setCareSyncError("Сначала заберите награду за прошлый уход.");
      return;
    }
    if (!canStartV2Care(stateRef.current.game.v2EnergySeconds)) {
      setCareSyncError(
        `Нужно не меньше ${V2_CARE_MIN_START_SECONDS} сек. энергии для ухода.`,
      );
      return;
    }
    setActionLoading(true);
    setCareSyncError(null);
    try {
      const started = await api.startV2Care();
      v2CareFinishedCycleRef.current = null;
      resetCareUiChrome();
      commitState(applyV2CareStartToState(stateRef.current, started));
      // Settle inside start may mature roots — sync mask/timer.
      await syncRootsFromServer();
      pendingSpendRef.current = {};
      waterScoreRef.current = 0;
      sunScoreRef.current = 0;
      fertilizerScoreRef.current = 0;
      setWaterResultPct(null);
      setLightResultPct(null);
      setFertilizerResultPct(null);

      if (openMinigame) {
        const secs = durationFromServerAllocation(started.allocation, openMinigame);
        if (secs >= 5 && !started.completed[openMinigame]) {
          setActiveMinigame(openMinigame);
        }
      }
    } catch (err) {
      setCareSyncError(careErrorMessage(err));
      await recoverCareFromServer();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleStartSession(openMinigame?: "water" | "sun" | "fertilizer") {
    // v3 owns the cycle — never session/start or v2 Care start.
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return;
    if (ENABLE_ECONOMY_V2_CARE) {
      return handleStartV2Care(openMinigame);
    }
    if (activitiesLocked || game.sessionInProgress || actionLoading) return;
    console.log("[Session] Start button clicked, locked:", locked, "v2Energy:", v2EnergySeconds, "inProgress:", game.sessionInProgress);
    setActionLoading(true);
    try {
      await api.startSession();
      console.log("[Session] Started successfully");
      resetCareUiChrome();
      commitState({
        ...stateRef.current,
        game: { ...stateRef.current.game, sessionInProgress: true, water: false, sun: false, fertilizer: false },
      });
      pendingSpendRef.current = {};
      if (openMinigame) {
        const energy = Math.max(0, Math.floor(Number(stateRef.current.game.v2EnergySeconds) || 0));
        const alloc = computeLiveAllocation(energy, {
          water: false,
          sun: false,
          fertilizer: false,
        });
        armSpendForActivity(openMinigame, alloc);
        setActiveMinigame(openMinigame);
      }
    } catch (err: any) {
      const status = err?.status ?? 0;
      if (status === 429) {
        console.warn("[Session] Still on cooldown (429) — try Debug > Сброс сессии");
      } else {
        console.error("[Session] Failed to start:", err);
      }
    } finally {
      setActionLoading(false);
    }
  }

  /**
   * Atomic v2 Care activity: spend + score + XP (+ pending rewards on 3rd).
   * Does not call session/action. Idempotent repeats are OK (spentSeconds=0).
   */
  async function syncV2CareActivity(
    type: CareActivity,
    skillScore: number,
    collected?: number,
  ): Promise<
    | {
        ok: true;
        allCompleted: boolean;
        cycleId: string;
        sessionComplete: boolean;
        result: Awaited<ReturnType<typeof api.completeV2CareActivity>>;
      }
    | { ok: false }
  > {
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) {
      return { ok: false };
    }
    const cycleId = stateRef.current.game.v2Care?.cycleId;
    if (!cycleId) {
      setCareSyncError("Цикл ухода не найден. Обновляем состояние…");
      await recoverCareFromServer();
      return { ok: false };
    }
    try {
      const result = await api.completeV2CareActivity(cycleId, type, {
        skillScore,
        collected,
      });
      commitState(applyV2CareActivityToState(stateRef.current, result));
      await syncRootsFromServer();
      setPendingActivitySync(null);
      setCareSyncError(null);
      return {
        ok: true,
        allCompleted: !!result.allCompleted,
        cycleId: result.cycleId,
        sessionComplete: !!result.sessionComplete,
        result,
      };
    } catch (err) {
      setPendingActivitySync(type);
      setCareSyncError(careErrorMessage(err));
      await recoverCareFromServer();
      return { ok: false };
    }
  }

  /** Apply sessionComplete UI from atomic v2 activity response (server money only). */
  function applyV2CareSessionCompleteUi(
    result: Awaited<ReturnType<typeof api.completeV2CareActivity>>,
  ) {
    const curGame = stateRef.current.game;
    // Money comes only from server — never recompute base/bonus on the client.
    const base = result.baseReward ?? 0;
    const bonus = result.bonusReward ?? 0;
    const totalReward = base + bonus;
    const rewardForMm =
      totalReward > 0
        ? totalReward
        : (result.pendingBaseReward ?? 0) + (result.pendingBonusReward ?? 0);
    if (result.scores?.water != null) waterScoreRef.current = result.scores.water;
    if (result.scores?.sun != null) sunScoreRef.current = result.scores.sun;
    if (result.scores?.fertilizer != null) {
      fertilizerScoreRef.current = result.scores.fertilizer;
    }
    // Keep cube fills from saved skill scores (do not clear on sessionComplete).
    if (result.scores?.water != null) {
      setWaterResultPct((prev) =>
        mergeActivityFillPercent(prev, activityResultFillPercent(result.scores.water)),
      );
    }
    if (result.scores?.sun != null) {
      setLightResultPct((prev) =>
        mergeActivityFillPercent(prev, activityResultFillPercent(result.scores.sun)),
      );
    }
    if (result.scores?.fertilizer != null) {
      setFertilizerResultPct((prev) =>
        mergeActivityFillPercent(
          prev,
          activityResultFillPercent(result.scores.fertilizer),
        ),
      );
    }
    const wPct = activityResultFillPercent(waterScoreRef.current);
    const sPct = activityResultFillPercent(sunScoreRef.current);
    const fPct = activityResultFillPercent(fertilizerScoreRef.current);
    const { newMM: mmAfter, newRemainder: remAfter } = applyTreeGrowth(
      rewardForMm,
      curGame.treeGrowthMM ?? 0,
      curGame.treeGrowthRemainder ?? 0,
    );
    const xpForUi = result.xpGained ?? result.totalCycleXp ?? 0;
    const mmGained = Math.max(0, mmAfter - (curGame.treeGrowthMM ?? 0));
    setSessionScores({
      water: wPct,
      sun: sPct,
      fert: fPct,
      xp: xpForUi,
      base,
      bonus,
      mm: mmGained,
    });
    pendingXpRef.current = {
      xpGained: xpForUi,
      newLevel: result.newLevel,
      xpHistory: result.xpHistory,
      levelUp: result.levelUp,
      newMM: mmAfter,
      newRemainder: remAfter,
      playerXpAbsolute: result.playerXp,
    };
    // Fill percentages already merged above — then enter completed phase (never skip fill on live play).
    skipCareFillAnimationRef.current = false;
    dispatchCarePhase({ type: "all_done" });
    checkPendingAchievements();
  }

  /** Sun burst on the tree — same beat as Care XP, after «Уход». */
  function playSunRewardAnim() {
    animParticlesRef.current = [14, 22, 31, 40, 50, 60, 69, 78];
    setActiveAnim("sun");
    void treeControls.start({
      filter: ["brightness(1)", "brightness(1.35)", "brightness(1)"],
      scale: [1, 1.04, 1],
      transition: { duration: 0.38, ease: "easeInOut" },
    });
    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    animTimerRef.current = setTimeout(() => setActiveAnim(null), 2800);
  }

  /**
   * Water / fertilizer: XP popup then income coin (no мм, no apples, no shovel).
   */
  function playWarehouseGearProgressAward() {
    const nextPct = displayGearProgressPercent(
      parseWarehousePublic(stateRef.current.game.warehouse).gearProgress,
    );
    gearProgressHoldRef.current = false;
    setGearProgressAnimate(true);
    requestAnimationFrame(() => {
      setDisplayedGearProgress(nextPct);
      setGearProgressPulse(true);
      window.setTimeout(() => {
        setGearProgressPulse(false);
        setGearProgressAnimate(false);
      }, 1600);
    });
  }

  function syncDisplayedAppleProgress(raw: unknown) {
    if (appleProgressUiHoldRef.current) return;
    setAppleProgress(displayAppleProgressPercent(raw));
  }

  function playAppleProgressAward() {
    if (!appleProgressUiHoldRef.current) return;
    appleProgressUiHoldRef.current = false;
    const nextPct = displayAppleProgressPercent(
      stateRef.current.game.appleProgress,
    );
    setAppleProgressAnimate(true);
    requestAnimationFrame(() => {
      setAppleProgress(nextPct);
      setAppleProgressPulse(true);
      window.setTimeout(() => {
        setAppleProgressPulse(false);
        setAppleProgressAnimate(false);
      }, 1600);
    });
  }

  function flashWarehouseGearAwardPopup(amount: number) {
    const gained = parseWarehouseGearAward(amount);
    if (!(gained > 0)) return;
    setWarehouseGearGainPopup(gained);
    if (warehouseGearGainTimerRef.current) {
      clearTimeout(warehouseGearGainTimerRef.current);
    }
    warehouseGearGainTimerRef.current = setTimeout(() => {
      setWarehouseGearGainPopup(0);
      warehouseGearGainTimerRef.current = null;
    }, WAREHOUSE_GEAR_GAIN_MS);
  }

  function handleWarehouseGearCollect() {
    if (warehouseGearCollectedRef.current) return;
    warehouseGearCollectedRef.current = true;
    setShowWarehouseGearToken(false);
    pulseRewardCollect("gold-coin");
    flashWarehouseGearAwardPopup(
      warehouseGearAwardRef.current || warehouseGearAward,
    );
    playWarehouseGearProgressAward();
  }

  function handleGoToProductionRewards() {
    if (!tutorialDone) return;
    const payout = productionPayoutRef.current;
    productionPayoutRef.current = null;
    const productionKind = lastCompletedActivityRef.current;
    const gearAward = parseWarehouseGearAward(payout?.gearAward);
    if (productionKind === "fertilizer") {
      if (gearAward > 0) {
        warehouseGearCollectedRef.current = false;
        warehouseGearAwardRef.current = gearAward;
        setWarehouseGearAward(gearAward);
      } else {
        playWarehouseGearProgressAward();
      }
    }
    if (!payout) return;

    setRewardCoinHost(productionKind === "fertilizer" ? "warehouse" : "tree");
    if (productionKind === "fertilizer" || productionKind === "water") {
      animParticlesRef.current = [14, 22, 31, 40, 50, 60, 69, 78];
      setActiveAnim(productionKind);
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      animTimerRef.current = setTimeout(() => setActiveAnim(null), 2800);
    }

    if (payout.xp > 0) {
      setXpFlashAmount(payout.xp);
      setShowXpPopup(true);
      const xpTimer = setTimeout(() => {
        const cur = stateRef.current;
        commitState({
          ...cur,
          game: {
            ...cur.game,
            playerXP: payout.playerXp || (cur.game.playerXP ?? 0) + payout.xp,
            playerLevel: payout.playerLevel || cur.game.playerLevel,
          },
        });
        setXpGainAmount(payout.xp);
        setShowXpPopup(false);
      }, 1400);
      growthTimeoutsRef.current.push(xpTimer);
    }

    const coinTimer = setTimeout(() => {
      setSessionScores({
        water: 0,
        sun: 0,
        fert: 0,
        xp: payout.xp,
        base: payout.base,
        bonus: payout.bonus,
        mm: 0,
      });
      if (productionKind === "fertilizer" && gearAward > 0) {
        setShowWarehouseGearToken(true);
      }
      const coinSlots = careRewardIncomeCoinSlots(payout.base, payout.bonus);
      setWarehouseRewardPaired(
        productionKind === "fertilizer" && gearAward > 0 && coinSlots > 0,
      );
      if (coinSlots <= 0) {
        if (gearAward > 0) scheduleTreeRewardAutoCollect();
        return;
      }
      rewardWaveHasIncomeCoinRef.current = true;
      setAppleCount(coinSlots);
      appleCountRef.current = coinSlots;
      applesCreditedThisWaveRef.current = 0;
      rewardAppleWaveActiveRef.current = true;
      collectedAppleIndicesRef.current = [];
      setCollectedAppleIndices([]);
      setShowApples(true);
      scheduleTreeRewardAutoCollect();
    }, payout.xp > 0 ? 1600 : 200);
    growthTimeoutsRef.current.push(coinTimer);
  }

  /**
   * Final Care reward presentation (XP → tree growth → apples → income).
   * @param scoresOverride — required when called from async v3 claim before re-render.
   */
  function handleGoToRewards(
    scoresOverride?: {
      water: number;
      sun: number;
      fert: number;
      xp: number;
      base: number;
      bonus: number;
      mm: number;
      apples?: number;
    } | null,
  ) {
    // Hard gate: Tutorial exit / completion must never start this queue.
    if (!tutorialDone) return;
    setRewardCoinHost("tree");
    const px = pendingXpRef.current;
    pendingXpRef.current = null;
    const pendingGrowth = pendingCareGrowthRef.current;
    pendingCareGrowthRef.current = null;
    const scores = scoresOverride ?? sessionScores;

    // Drop any leftover interval from a prior cycle so мм accrual always runs.
    if (growthIntervalRef.current) {
      clearInterval(growthIntervalRef.current);
      growthIntervalRef.current = null;
    }

    // Ack already cleared the cycle journal — use the award frozen on scores.
    const redApples = applesFromV3CareScores(
      scores,
      stateRef.current.game.v3Roots?.careCycle?.rewardPreview,
    );
    const coinSlots = careRewardIncomeCoinSlots(
      scores?.base ?? 0,
      scores?.bonus ?? 0,
    );
    rewardWaveHasIncomeCoinRef.current = coinSlots > 0;
    const newAppleCount = redApples + coinSlots;
    setAppleCount(newAppleCount);
    appleCountRef.current = newAppleCount;
    applesCreditedThisWaveRef.current = 0;
    rewardAppleWaveActiveRef.current = false;
    setShowApples(false);

    const playGrowthThenRewards = () => {
      setShowGrowthAnim(true);
      // Apply мм + left-of-tree +N мм accrual (same beat as tutorial; not on coin/claimAll).
      // Prefer the absolute target frozen at claim time — displayGrowthMMRef may
      // already match the server after a poll race on a later Care cycle.
      const fromMM = displayGrowthMMRef.current;
      const mmAmt = Math.max(
        0,
        pendingGrowth?.delta ?? scores?.mm ?? 0,
      );
      const toMM =
        pendingGrowth != null
          ? pendingGrowth.toMm
          : px != null && Number(px.newMM) > fromMM
            ? Number(px.newMM)
            : fromMM + mmAmt;
      const toRem =
        pendingGrowth != null
          ? pendingGrowth.remainder
          : px != null && Number(px.newMM) >= toMM
            ? px.newRemainder
            : (stateRef.current.game.treeGrowthRemainder ?? 0);
      if (toMM > fromMM) {
        const cur = stateRef.current;
        commitState({
          ...cur,
          game: {
            ...cur.game,
            treeGrowthMM: toMM,
            treeGrowthRemainder: toRem,
          },
        });
        displayGrowthMMRef.current = toMM;
        setDisplayGrowthMM(toMM);
        animateGrowth(fromMM, toMM);
      } else if (toMM > (stateRef.current.game.treeGrowthMM ?? 0)) {
        // Display already advanced; still persist absolute if state lagged.
        const cur = stateRef.current;
        commitState({
          ...cur,
          game: {
            ...cur.game,
            treeGrowthMM: toMM,
            treeGrowthRemainder: toRem,
          },
        });
      }
      // Release poll freeze only after local mm is committed.
      deferTreeGrowthUntilSpectacleRef.current = false;
      if (mmAmt > 0) {
        setMmPopupAmount(mmAmt);
        setShowMmPopup(true);
        const mmPopupTimer = setTimeout(() => {
          setShowMmPopup(false);
          setMmPopupAmount(0);
        }, 1400);
        growthTimeoutsRef.current.push(mmPopupTimer);
      }

      // Яблоки и монетка после вспышки +мм (доход — при сборе монетки).
      const appleTimer = setTimeout(() => {
        setShowGrowthAnim(false);
        collectedAppleIndicesRef.current = [];
        setCollectedAppleIndices([]);
        applesCreditedThisWaveRef.current = 0;
        if (appleCountRef.current <= 0) {
          rewardAppleWaveActiveRef.current = false;
          return;
        }
        rewardAppleWaveActiveRef.current = true;
        setShowApples(true);
        scheduleTreeRewardAutoCollect();
      }, 1800);
      growthTimeoutsRef.current.push(appleTimer);
    };

    // Step 1 — immediately freeze care button, sun burst + XP popup, apply XP
    playSunRewardAnim();
    setCareClicked(true);
    // Reset so LevelWidget re-fires when the same xp amount repeats next cycle.
    setXpGainAmount(null);
    if (scores && scores.xp > 0) {
      setXpFlashAmount(scores.xp);
      setShowXpPopup(true);
    }
    const xpTimer = setTimeout(() => {
      if (px) {
        const cur = stateRef.current;
        commitState({
          ...cur,
          game: {
            ...cur.game,
            playerXP:
              px.playerXpAbsolute !== undefined
                ? px.playerXpAbsolute
                : (cur.game.playerXP ?? 0) + px.xpGained,
            playerLevel: px.newLevel ?? cur.game.playerLevel,
            xpHistory: (px.xpHistory as typeof cur.game.xpHistory) ?? cur.game.xpHistory,
          },
        });
        if (scores && scores.xp > 0) setXpGainAmount(scores.xp);
        if (px.levelUp && px.newLevel) setLevelUpData({ level: px.newLevel });
      }
      setShowXpPopup(false);
      playGrowthThenRewards();
    }, scores && scores.xp > 0 ? 1400 : 0);
    growthTimeoutsRef.current.push(xpTimer);

    // Step 2 — legacy: split «Уход» → inactive trio. v3: keep the field's
    // activity row (Care = sun only) — do not expand into water/fertilizer.
    if (useV3) {
      setShowActivityGhost(true);
    } else {
      const ghostTimer = setTimeout(() => beginCareShovelDiverge(), 800);
      growthTimeoutsRef.current.push(ghostTimer);
    }
  }

  /**
   * Legacy mock path only. Production Care (ENABLE_ECONOMY_V2_CARE) must never
   * call the debug energy endpoint for activity completion.
   */
  async function spendV2EnergyAfterAction(type: GameType) {
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return;
    if (ENABLE_ECONOMY_V2_CARE) return;
    if (!SHOW_ECONOMY_V2_MOCKS) return;
    const spendSec = Math.max(0, pendingSpendRef.current[type] ?? 0);
    delete pendingSpendRef.current[type];
    if (spendSec <= 0) {
      return;
    }
    const id = ++energyMutationIdRef.current;
    try {
      const res = await api.debugEconomyV2Energy({ deltaSeconds: -spendSec });
      // Drop stale responses superseded by a newer fill/reset from the debug panel.
      if (id !== energyMutationIdRef.current) {
        return;
      }
      const next = applyEconomyV2EnergyToState(stateRef.current, {
        v2EnergySeconds: res.game.v2EnergySeconds,
        v2EnergyAnchorAt: res.game.v2EnergyAnchorAt,
        lastSessionTime: res.game.lastSessionTime,
        missedSessions: res.game.missedSessions,
        v2Roots: res.game.v2Roots,
      });
      commitState(next);
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[v2 energy spend]", err);
    }
  }

  async function handleMinigameComplete(type: GameType, skillScore: number, count: number) {
    setActiveMinigame(null);
    const safe = coerceMinigameSkillScore(skillScore);
    if (type === "water")      waterScoreRef.current = safe;
    if (type === "sun")        sunScoreRef.current = safe;
    if (type === "fertilizer") fertilizerScoreRef.current = safe;
    const pct = activityResultFillPercent(safe);
    lastCompletedActivityRef.current = type;
    if (type === "water")      setWaterResultPct(pct);
    if (type === "sun")        setLightResultPct(pct);
    if (type === "fertilizer") setFertilizerResultPct(pct);
    // Mid-cycle: keep same fill node — paint 0% then target% (not mount-at-target).
    setDisplayFillHeights((d) => ({ ...d, [type]: 0 }));
    fillRevealCancelRef.current?.();
    fillRevealCancelRef.current = scheduleFillHeightReveal(() => {
      setDisplayFillHeights((d) => ({ ...d, [type]: pct }));
      fillRevealCancelRef.current = null;
    });

    const waterScore      = waterScoreRef.current || 0;
    const sunScore        = sunScoreRef.current || 0;
    const fertilizerScore = fertilizerScoreRef.current || 0;
    // Combined score 0-80: average of three normalized scores
    const combined = Math.min(100, Math.round((waterScore + sunScore + fertilizerScore) / 3));
    skillScoreRef.current = combined;

    console.log({ waterScore, sunScore, fertilizerScore, skillScore: combined });

    // Tutorial: legacy = local-only; v3 = real Care finish/ack (fall through).
    if (!tutorialDone) {
      if (!(useV3RootsUi && isV3TutorialLiveCareStep(tutorialStep))) {
        if (type === "water") {
          setTutorialStep("sun-intro");
          setActiveMinigame(null);
        } else if (type === "sun") {
          setTutorialStep("fertilizer-intro");
          setActiveMinigame(null);
        } else {
          setActiveMinigame(null);
          setTutorialStep("complete");
          setShowTutorialCompletionCard(true);
          skipCareFillAnimationRef.current = false;
          dispatchCarePhase({ type: "all_done" });
        }
        return;
      }
      // v3 tutorial continues into finishV3CareActivity below.
    }

    // Economy v3 Care activity: finish → fill → acknowledge.
    // Never call v2 Care / session / energy spend on this path.
    if (useV3RootsUi) {
      const session = stateRef.current.game.v3Roots?.careSession;
      const isV3Activity =
        session != null &&
        session.activity === type &&
        (session.status === "active" || session.status === "completed");
      if (isV3Activity) {
        if (session.status === "completed") {
          // F5 recovery: finish already applied — show fill then ack.
          const skillForFill =
            session.skill != null && Number.isFinite(session.skill)
              ? Math.round(session.skill * 100)
              : safe;
          const pct = activityResultFillPercent(skillForFill);
          lastCompletedActivityRef.current = type;
          if (type === "water") setWaterResultPct(pct);
          if (type === "sun") setLightResultPct(pct);
          if (type === "fertilizer") setFertilizerResultPct(pct);
          setDisplayFillHeights((d) => ({ ...d, [type]: 0 }));
          fillRevealCancelRef.current?.();
          fillRevealCancelRef.current = scheduleFillHeightReveal(() => {
            setDisplayFillHeights((d) => ({ ...d, [type]: pct }));
            fillRevealCancelRef.current = null;
          });
          setV3PendingAck(type);
          if (shouldAutoAckV3CareActivity(type, tutorialDoneRef.current)) {
            window.setTimeout(() => {
              void acknowledgeV3CareActivityOnce(type);
            }, 1000);
          }
          return;
        }
        const skill = minigameScoreToV3Skill(safe);
        await finishV3CareActivityWithSkill(type, skill, safe, count);
        return;
      }
      // v3 exclusive: no fallthrough to v2 Care / session/action.
      if (import.meta.env.DEV) {
        console.warn(
          "[v3] minigame complete without matching careSession — ignoring",
          type,
        );
      }
      return;
    }

    const rect = gameAreaRef.current?.getBoundingClientRect();
    const x = (rect?.width ?? 200) / 2;
    const y = (rect?.height ?? 200) / 2;

    if (ENABLE_ECONOMY_V2_CARE) {
      // Single atomic call: spend + score + XP (+ pending rewards on 3rd).
      // Never call session/action or debug energy spend in this path.
      // finishV2Care clears snapshot after UI has the sessionComplete payload.
      const spent = await syncV2CareActivity(type, safe, count);
      if (!spent.ok) return;
      // Prefer sessionComplete; also honor allCompleted so shovel UI cannot be skipped.
      if (spent.sessionComplete || spent.allCompleted) {
        applyV2CareSessionCompleteUi(spent.result);
        await finishV2CareOnce(spent.cycleId);
      }
      return;
    }

    // Persist session action first, then spend energy — avoids racing two onStateChange writes.
    const ok = await doAction(type, x, y, safe, count);
    if (ok) await spendV2EnergyAfterAction(type);
  }

  async function retryPendingCareSync() {
    if (!pendingActivitySync || actionLoading) return;
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return;
    const type = pendingActivitySync;
    setActionLoading(true);
    try {
      if (ENABLE_ECONOMY_V2_CARE) {
        const score =
          type === "water"
            ? waterScoreRef.current
            : type === "sun"
              ? sunScoreRef.current
              : fertilizerScoreRef.current;
        const spent = await syncV2CareActivity(type, score);
        if (!spent.ok) return;
        if (spent.sessionComplete || spent.allCompleted) {
          applyV2CareSessionCompleteUi(spent.result);
          await finishV2CareOnce(spent.cycleId);
        }
        setPendingActivitySync(null);
        setCareSyncError(null);
      }
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAction(action: "water" | "sun" | "fertilizer", e: React.MouseEvent) {
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return;
    if (game[action] || actionLoading) return;
    const rect = gameAreaRef.current?.getBoundingClientRect();
    const x = e.clientX - (rect?.left ?? 0);
    const y = e.clientY - (rect?.top ?? 0);
    doAction(action, x, y);
  }

  async function doAction(action: "water" | "sun" | "fertilizer", x: number, y: number, scoreOverride?: number, count?: number): Promise<boolean> {
    // Prefer stateRef so overlapping Care sync cannot race a stale render snapshot.
    if (!mayUseLegacyCareSessionFlow(stateRef.current.game.v3Roots)) return false;
    if (stateRef.current.game[action] || actionLoading) return false;

    setActionLoading(true);
    try {
      const result = await api.doAction(action, scoreOverride ?? skillScoreRef.current, count);
      const labels: Record<string, string> = { water: "💧", sun: "☀️", fertilizer: "🫘" };
      addFloater(labels[action], x, y);

      // Используем stateRef.current чтобы избежать stale closure после await
      const curState = stateRef.current;
      const curGame = curState.game;

      let nextGame = { ...curGame, [action]: true };

      if (result.sessionComplete) {
        const finishedTime = Date.now();
        nextGame = {
          ...nextGame,
          water: true, sun: true, fertilizer: true,
          sessionInProgress: false,
          lastSessionTime: finishedTime,
          missedSessions: 0,
          pendingBaseReward: (curGame.pendingBaseReward ?? 0) + (result.baseReward ?? 0),
          pendingBonusReward: (curGame.pendingBonusReward ?? 0) + (result.bonusReward ?? 0),
          pendingStoredSessions: result.storedSessions ?? 1,
          // XP/level applied later in handleGoToRewards
        };
        console.log(`[Session complete] base=${result.baseReward} bonus=${result.bonusReward} xp=+${result.xpGained} level=${result.newLevel}`);
        const wPct = Math.round((waterScoreRef.current / 100) * 100);
        const sPct = Math.round((sunScoreRef.current / 100) * 100);
        const fPct = Math.round((fertilizerScoreRef.current / 100) * 100);
        const totalReward = (result.baseReward ?? 0) + (result.bonusReward ?? 0);
        const { newMM: mmAfter, newRemainder: remAfter } = applyTreeGrowth(totalReward, curGame.treeGrowthMM ?? 0, curGame.treeGrowthRemainder ?? 0);
        const mmGained = mmAfter - (curGame.treeGrowthMM ?? 0);
        setSessionScores({ water: wPct, sun: sPct, fert: fPct, xp: result.xpGained ?? 0, base: result.baseReward ?? 0, bonus: result.bonusReward ?? 0, mm: mmGained });
        // Save XP/level/MM to apply on "Ухаживать" click
        pendingXpRef.current = {
          xpGained: result.xpGained ?? 0,
          newLevel: result.newLevel,
          xpHistory: result.xpHistory,
          levelUp: result.levelUp,
          newMM: mmAfter,
          newRemainder: remAfter,
        };
        skipCareFillAnimationRef.current = false;
        dispatchCarePhase({ type: "all_done" });
        commitState({ ...curState, game: nextGame });
        checkPendingAchievements();
      } else {
        // Явно ставим sessionInProgress: true — защита от устаревшего stateRef
        commitState({ ...curState, game: { ...nextGame, sessionInProgress: true } });
        // Mid-session: stay on activities phase (never re-enter shovel chrome).
        dispatchCarePhase({ type: "reset" });
      }
      return true;
    } catch {
      return false;
    } finally {
      setActionLoading(false);
    }
  }

  async function handleClaimAll(applesCollected = 0) {
    // Read pending from stateRef — not render closure (tutorial quiet settle
    // runs in the same turn as claim commit, before re-render).
    const pendingNow = stateRef.current.game;
    const pbNow = pendingNow.pendingBaseReward ?? 0;
    const pbonNow = pendingNow.pendingBonusReward ?? 0;
    if (claiming || (pbNow <= 0 && pbonNow <= 0)) return;
    setClaiming(true);
    try {
      const incomeObject = farmActivityIncomeObjectForFieldMode(viewMode);
      const result = await api.claimAll(applesCollected, incomeObject);
      const total = result.totalAmount ?? 0;
      const cur = stateRef.current;
      const today = new Date().toLocaleDateString("ru-RU");
      // Вставляем новые записи в НАЧАЛО массива (поддерживаем DESC-порядок как в БД).
      // Бонус идёт первым — у него выше id в таблице (вставляется после base).
      const newEntries: { date: string; amount: number; type: "base" | "bonus" }[] = [];
      if ((result.bonusAmount ?? 0) > 0)
        newEntries.push({ date: today, amount: result.bonusAmount, type: "bonus" });
      if ((result.baseAmount ?? 0) > 0)
        newEntries.push({ date: today, amount: result.baseAmount, type: "base" });
      const newHistory = [...newEntries, ...cur.history];
      // Money + apples only. Tree mm is applied on the +мм accrual beat
      // (handleGoToRewards) — never with the income coin / claimAll.
      // Prefer server absolute apple total after claim — but never jump the
      // basket while red apples are still on the tree (coin-first path).
      const redsInWave = Math.max(0, appleCountRef.current - 1);
      const waveStillCollecting =
        rewardAppleWaveActiveRef.current &&
        applesCreditedThisWaveRef.current < redsInWave;
      const serverApples =
        typeof result.totalApples === "number" && Number.isFinite(result.totalApples)
          ? Math.max(0, Math.floor(result.totalApples))
          : null;
      const claimedApples = waveStillCollecting
        ? Math.max(0, cur.game.totalApples ?? 0)
        : serverApples != null
          ? serverApples
          : Math.max(0, cur.game.totalApples ?? 0);
      if (!waveStillCollecting && serverApples != null) {
        setTotalApples(claimedApples);
      }
      const nextFarm =
        result.farmCapital != null
          ? result.farmCapital
          : applyObjectIncomeToFarmCapital(
              cur.balances.farmCapital,
              incomeObject,
              total,
            );
      commitState({
        ...cur,
        balances: {
          ...cur.balances,
          balance:
            typeof result.balance === "number"
              ? result.balance
              : incomeObject === "tree"
                ? cur.balances.balance + total
                : cur.balances.balance,
          vaultBalance:
            typeof result.vaultBalance === "number"
              ? result.vaultBalance
              : cur.balances.vaultBalance ?? 0,
          earned:
            typeof result.earned === "number"
              ? result.earned
              : cur.balances.earned + total,
          farmCapital: nextFarm,
        },
        game: {
          ...cur.game,
          pendingBaseReward: 0,
          pendingBonusReward: 0,
          totalApples: claimedApples,
        },
        history: newHistory.slice(0, 30),
      });
      setHistoryNotif(true);
      api.getLeaderboard()
        .then(r => setLeaderboard(r.players))
        .catch(() => {});
    } catch (err) {
      console.error("[Claim all] failed:", err);
    } finally {
      setClaiming(false);
    }
  }

  function formatPercent(value: number) {
    return value.toFixed(2) + " %";
  }

  /** Accrual history: Care base/bonus sessions + excess / Metelka + tutorial. */
  const sessionHistory = (() => {
    const items = [...state.history].reverse();
    const sessions: {
      date: string;
      base: number;
      bonus: number;
      total: number;
      kind: "activity" | "excess" | "metelka" | "tutorial";
    }[] = [];
    let i = 0;
    while (i < items.length) {
      const item = items[i];
      const next = items[i + 1];
      const type = String(item.type);
      const nextType = next ? String(next.type) : "";
      const date = formatIncomeHistoryDate(item.date);

      if (type === "tutorial") {
        sessions.push({
          date,
          base: item.amount,
          bonus: 0,
          total: item.amount,
          kind: "tutorial",
        });
        i += 1;
        continue;
      }

      const isCarePair =
        (type === "base" || type === "bonus") &&
        (nextType === "base" || nextType === "bonus") &&
        nextType !== type;
      if (isCarePair && next) {
        sessions.push({
          date,
          base: type === "base" ? item.amount : next.amount,
          bonus: type === "bonus" ? item.amount : next.amount,
          total: item.amount + next.amount,
          kind: "activity",
        });
        i += 2;
        continue;
      }

      const isExcessPair =
        (type === "excess_base" || type === "excess_bonus") &&
        (nextType === "excess_base" || nextType === "excess_bonus") &&
        nextType !== type;
      if (isExcessPair && next) {
        sessions.push({
          date,
          base: type === "excess_base" ? item.amount : next.amount,
          bonus: type === "excess_bonus" ? item.amount : next.amount,
          total: item.amount + next.amount,
          kind: "excess",
        });
        i += 2;
        continue;
      }

      if (type === "base" || type === "bonus") {
        sessions.push({
          date,
          base: type === "base" ? item.amount : 0,
          bonus: type === "bonus" ? item.amount : 0,
          total: item.amount,
          kind: "activity",
        });
      } else if (type === "metelka") {
        sessions.push({
          date,
          base: 0,
          bonus: 0,
          total: item.amount,
          kind: "metelka",
        });
      } else {
        sessions.push({
          date,
          base: type === "excess_base" ? item.amount : 0,
          bonus: type === "excess_bonus" ? item.amount : 0,
          total: item.amount,
          kind: "excess",
        });
      }
      i += 1;
    }
    return sessions;
  })();

  const avgPercent = computeAverageIncomePercent(sessionHistory);

  return (
    <div className={`game-page${!tutorialDone ? " game-page-tutorial" : ""}`}>
      {/* PLAY FIELD — full-bleed sky; gear floats top-right (no top nav bar) */}
      <div
        className={`game-area${
          useUndergroundRootsScene ? " game-area--v2-mocks" : ""
        }${useV3RootsUi ? " game-area--v3-roots" : ""}${
          undergroundRootsMasked ? " game-area--underground-masked" : ""
        }${rewardCollecting ? " game-area--reward-collecting" : ""        }${
          excessCleaning ? " game-area--metelka-cleaning" : ""
        }`}
        ref={gameAreaRef}
        data-field-layout={fieldLayout}
        data-world-width="1920"
        data-world-height="1080"
        data-v3-roots-scene={useV3RootsUi ? "true" : undefined}
        style={
          {
            "--field-camera-x": `${fieldCameraX}px`,
            "--field-camera-y": `${fieldCameraY}px`,
            ...fieldIsoCssVars(),
          } as CSSProperties
        }
        data-field-mode={viewMode}
        data-excess-ledger-grey={excessUiGrey ? "true" : undefined}
        data-underground-masked={
          undergroundRootsMasked ? "true" : undefined
        }
        data-reward-collecting={rewardCollecting ? "true" : undefined}
      >
        {/* Settings gear: only after tutorial. */}
        {tutorialDone && (
        <div className="game-top-controls" data-field-settings="true">
          <div ref={settingsRef} className="game-gear-wrap">
            <button
              type="button"
              className="game-gear-btn"
              data-settings-gear="true"
              onClick={() => setShowSettings(s => !s)}
              title="Настройки"
            >
              <Settings size={14} strokeWidth={2.25} />
            </button>
            <AnimatePresence>
              {showSettings && (
                <motion.div
                  className="game-settings-dropdown"
                  data-settings-dropdown="true"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                >
                  <SettingsWidget
                    onClose={() => setShowSettings(false)}
                    onOpenDailyReward={() => { setShowSettings(false); setShowStreakWidget(true); }}
                    dailyAvailable={localStorage.getItem("streak_widget_date") !== localCalendarDateISO()}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        )}
        {tutorialDone && (
          <>
            <span className="game-beta-floating game-beta-floating--left">
              {APP_VERSION}
            </span>
            <span
              className="game-beta-floating game-beta-floating--right"
              title={`Коммит ${APP_GIT_SHA}`}
            >
              {APP_GIT_SHA}
            </span>
          </>
        )}
        <GameAreaBg />
        <FieldPathLayer />
        <FieldIsoTileLayer />
        <FieldLogs />
        <FieldStumps />
        <FieldRocks />
        <FieldStubLots />
        <FieldLanterns />
        <FieldGroveTrees />
        <Mountain />
        <Pier />
        {/* Utility buttons — top-left. Level HUD is centered separately. */}
        <div className="field-level-host" data-field-level-host="true">
          {tutorialDone ? (
            <>
              <button
                type="button"
                className="game-gear-btn field-level-stages-btn"
                data-tree-stages-btn="true"
                aria-label="Стадии развития"
                title="Стадии дерева и склада"
                onClick={() => setShowTreeInfo(true)}
              >
                <Layers3 size={14} strokeWidth={2.25} />
              </button>
              <button
                type="button"
                className="game-gear-btn field-level-rating-btn"
                data-field-rating-btn="true"
                aria-label="Рейтинг"
                title="Рейтинг"
                onClick={() => setShowXpHistory(true)}
              >
                <Trophy size={14} strokeWidth={2.25} />
              </button>
              <button
                type="button"
                className="game-gear-btn field-level-vault-btn"
                data-field-vault-btn="true"
                aria-label="Сейф"
                title="Сейф"
                onClick={() => setShowVaultCapitalHelp(true)}
              >
                <VaultSafeIcon size={14} strokeWidth={2.25} />
              </button>
              <button
                type="button"
                className="game-gear-btn field-level-history-btn"
                data-field-history-btn="true"
                aria-label="История начислений"
                title="История начислений"
                onClick={() => {
                  setShowDepositInfo(true);
                  setHistoryNotif(false);
                }}
              >
                <ScrollText size={14} strokeWidth={2.25} />
                {historyNotif ? (
                  <span className="field-level-history-notif" aria-hidden="true" />
                ) : null}
              </button>
              <button
                type="button"
                className="game-gear-btn field-level-achievements-btn"
                data-field-achievements-btn="true"
                aria-label="Достижения"
                title="Достижения"
                onClick={() => setShowAchievements(true)}
              >
                <Medal size={14} strokeWidth={2.25} />
                {hasPendingAchievements ? (
                  <span className="ach-fire-dot" aria-hidden="true" />
                ) : null}
              </button>
            </>
          ) : null}
        </div>
        {/* Level HUD — top-center of the play field. */}
        <div className="field-level-badge-stack" data-field-level-badge-stack="true">
          {tutorialDone || tutorialShowLevelBadge || tutorialShowAppleBadge ? (
            <LevelWidget
              level={game.playerLevel ?? 1}
              totalXP={game.playerXP ?? 0}
              xpGain={xpGainAmount}
              onClick={() => setShowLevelModal(true)}
            />
          ) : (
            <div
              className="lvl-badge-slot"
              data-level-badge-slot="true"
              aria-hidden="true"
            />
          )}
          <AnimatePresence>
            {showXpPopup &&
              ((sessionScores != null && sessionScores.xp > 0) ||
                (xpFlashAmount != null && xpFlashAmount > 0)) && (
              <motion.div
                className="field-level-xp-popup topbar-reward-popup-xp"
                data-field-level-xp-popup="true"
                initial={{ opacity: 0, y: 6, scale: 0.85, x: "-50%" }}
                animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
                exit={{ opacity: 0, y: -4, scale: 0.85, x: "-50%" }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                <motion.span
                  className="xp-popup-icon"
                  data-xp-popup-star="true"
                  aria-hidden="true"
                  initial={{ scale: 0.5, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ duration: 0.28, ease: [0.34, 1.56, 0.64, 1] }}
                >
                  <Star size={16} strokeWidth={2.2} fill="currentColor" />
                </motion.span>
                <span className="xp-popup-label">
                  +{(sessionScores?.xp ?? xpFlashAmount) ?? 0} оп
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {/* Vault: hidden on welcome / plant; appears from capital-transfer on. */}
        {(tutorialDone ||
          (tutorialStep != null &&
            tutorialStep !== "welcome" &&
            tutorialStep !== "plant-sprout")) && (
          <div
            className="vault-field-host"
            data-vault-field-host="true"
            {...fieldIsoHostAttrs("vault")}
          >
            <IsoAnchorMarker objectId="vault" />
            <VaultWidget
              vaultBalance={vaultBalance}
              totalCapital={
                vaultBalance + Math.max(0, Number(balances.balance) || 0)
              }
              dragEnabled={
                !tutorialDone &&
                tutorialStep === "capital-transfer" &&
                capitalTransferPhase === "drag-vault" &&
                sproutPlanted &&
                !vaultTransferBusy
              }
              onDragActiveChange={(active) => {
                setVaultCapitalDragging(active);
                setCoinDropTargetActive(active);
              }}
              onTransfer={() => {
                void handleVaultCapitalTransfer();
              }}
              onClick={
                tutorialDone && canEnterVault(tutorialDone)
                  ? () => enterFieldMode("vault")
                  : undefined
              }
            />
          </div>
        )}
        <Dvorishche
          onClick={
            tutorialDone && canEnterDvorishche(tutorialDone)
              ? () => enterFieldMode("dvorishche")
              : undefined
          }
          coin={
            <AnimatePresence>
              {metelkaCoinVisible ? (
                <MetelkaRewardCoin
                  key="metelka-reward-coin"
                  placement="dvorishche"
                  radius={Math.round(APPLE_SIZES[0] * 1.3)}
                  claiming={metelkaClaimBusy}
                  error={metelkaClaimError}
                  onClaim={() => {
                    pulseRewardCollect("stone-coin");
                    handleClaimMetelkaPendingReward();
                  }}
                />
              ) : null}
            </AnimatePresence>
          }
        />
        {(tutorialDone || tutorialShowAppleBadge) && (
          <AppleBasket
            capital={farmCapital.storage}
            stage={warehouse.stage}
            dropHighlight={appleDropTargetActive}
            onWarehouseClick={
              tutorialDone && canEnterWarehouse(tutorialDone)
                ? () => enterFieldMode("warehouse")
                : undefined
            }
            coin={
              <AnimatePresence>
                {rewardCoinHost === "warehouse" &&
                (showApples || showWarehouseGearToken) ? (
                  <div
                    className={`tree-apples-overlay tree-apples-overlay-active${rewardCollecting ? " tree-apples-overlay--collecting" : ""}`}
                    data-warehouse-reward-coin="true"
                  >
                    <AnimatePresence>
                      {showWarehouseGearToken ? (
                        <motion.div
                          key="warehouse-gear-reward"
                          role="button"
                          tabIndex={0}
                          aria-label="Собрать шестерёнку"
                          className="tree-apple tree-apple-pending tree-apple-gear"
                          data-warehouse-reward-gear="true"
                          whileTap={{ scale: 1.12 }}
                          onClick={handleWarehouseGearCollect}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleWarehouseGearCollect();
                            }
                          }}
                          initial={{ opacity: 0, scale: 0 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{
                            opacity: 0,
                            scale: 0.2,
                            y: -56,
                            transition: { duration: 0.42, ease: "easeIn" },
                          }}
                          transition={{
                            duration: 0.5,
                            type: "spring",
                            stiffness: 220,
                            damping: 15,
                          }}
                          style={(() => {
                            const r = Math.round(CARE_REWARD_TOKEN_RADIUS * 1.15);
                            const pos = warehouseRewardTokenOffset({
                              kind: "gear",
                              paired: warehouseRewardPaired,
                              radius: r,
                            });
                            return {
                              width: r * 2,
                              height: r * 2,
                              left: pos.left,
                              top: pos.top,
                              marginLeft: pos.marginLeft,
                              marginTop: pos.topMargin,
                            };
                          })()}
                        >
                          <TreeRewardToken kind="gear" />
                        </motion.div>
                      ) : null}
                      {showApples
                        ? Array.from({ length: appleCount }, (_, i) => {
                        if (collectedAppleIndices.includes(i)) return null;
                        const r = Math.round(CARE_REWARD_TOKEN_RADIUS * 1.15);
                        const pos = warehouseRewardTokenOffset({
                          kind: "coin",
                          paired: warehouseRewardPaired,
                          radius: r,
                          coinIndex: i,
                        });
                        return (
                          <motion.div
                            key={`warehouse-coin-${i}`}
                            role="button"
                            tabIndex={0}
                            aria-label="Собрать монетку дохода"
                            className="tree-apple tree-apple-pending tree-apple-coin"
                            whileTap={{ scale: 1.12 }}
                            onClick={() => handleAppleClick(i)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleAppleClick(i);
                              }
                            }}
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            custom={{
                              manual: flyingAppleIndices.includes(i),
                              coin: true,
                            }}
                            variants={{
                              // Warehouse is right of the trunk — coin flies to the chest.
                              exit: ({
                                manual,
                              }: {
                                manual: boolean;
                                coin: boolean;
                              }) =>
                                manual
                                  ? {
                                      opacity: 0,
                                      scale: 0.2,
                                      y: 72,
                                      x: -20,
                                      transition: { duration: 0.42, ease: "easeIn" },
                                    }
                                  : {
                                      opacity: 0,
                                      scale: 0,
                                      transition: { duration: 0.22 },
                                    },
                            }}
                            exit="exit"
                            transition={{
                              delay: i * 0.35,
                              duration: 0.5,
                              type: "spring",
                              stiffness: 220,
                              damping: 15,
                            }}
                            style={{
                              width: r * 2,
                              height: r * 2,
                              left: pos.left,
                              top: pos.top,
                              marginLeft: pos.marginLeft,
                              marginTop: pos.topMargin,
                            }}
                          >
                            <TreeRewardToken kind="coin" />
                          </motion.div>
                        );
                      })
                        : null}
                    </AnimatePresence>
                  </div>
                ) : null}
              </AnimatePresence>
            }
            overlay={
              activeAnim === "fertilizer" ? (
                <div
                  className="field-object-anim-layer field-object-anim-layer--warehouse"
                  data-field-anim="fertilizer"
                >
                  {animParticlesRef.current.map((left, i) => (
                    <div
                      key={i}
                      className="fertilizer-particle"
                      style={{
                        left: `${left}%`,
                        animationDelay: `${i * 0.09}s`,
                      }}
                    />
                  ))}
                </div>
              ) : null
            }
            popup={
              <div className="apple-basket-popup-slot" aria-hidden={!showApplePopup}>
                <AnimatePresence>
                  {showApplePopup && applePopupCount > 0 && (
                    <motion.div
                      className="apple-basket-popup"
                      data-apple-basket-popup="true"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                    >
                      <span className="apple-popup-icon" aria-hidden="true">
                        <svg width="14" height="16" viewBox="-1 -1 15 17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M6.5 4C6.5 4 7 2 9 1" />
                          <path d="M6.5 4.5C3.5 4.5 1 7 1 10C1 12.5 2.5 14 4.5 14C5.5 14 6 13.5 6.5 13.5C7 13.5 7.5 14 8.5 14C10.5 14 12 12.5 12 10C12 7 9.5 4.5 6.5 4.5Z" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="apple-popup-label">+{applePopupCount} ябл</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            }
          />
        )}
        {(tutorialDone || tutorialShowAppleBadge) && (
          <Factory
            capital={farmCapital.juice}
            stage={factory.stage}
            onClick={
              tutorialDone && canEnterFactory(tutorialDone)
                ? () => enterFieldMode("factory")
                : undefined
            }
            overlay={
              activeAnim === "water" ? (
                <div
                  className="field-object-anim-layer field-object-anim-layer--factory"
                  data-field-anim="water"
                >
                  {animParticlesRef.current.map((left, i) => (
                    <div
                      key={i}
                      className="water-drop"
                      style={{
                        left: `${left}%`,
                        animationDelay: `${i * 0.09}s`,
                      }}
                    />
                  ))}
                  <div className="water-ripple" />
                </div>
              ) : null
            }
          />
        )}
        {excessCleaning && (
          <>
            <ExcessCleaningWebLayer
              session={game.v2Excess?.session}
              clearsEnabled={!excessResultPending && !metelkaFinishError}
              onClearInFlightChange={(count) => {
                excessFinishGuardRef.current.setClearInFlight(count);
              }}
              onRewardFloats={(floats) => {
                pushMetelkaRewardFloats(floats);
              }}
              onWebReward={(reward) => {
                // Record-only clear (v2): progress only — no XP/money UI or local credit.
                if (
                  reward.rewardDelta?.kind === "progress" ||
                  reward.kind === "progress"
                ) {
                  return;
                }
                // Legacy clear paths may still sync XP / balances.
                const next = applyEconomyV2ExcessDebugToState(stateRef.current, {
                  playerXp: reward.playerXp,
                  playerLevel: reward.playerLevel,
                });
                commitState({
                  ...next,
                  balances: {
                    ...stateRef.current.balances,
                    balance: reward.balances.balance,
                    earned: reward.balances.earned,
                  },
                });
                if (reward.xpGained > 0) {
                  setXpGainAmount(reward.xpGained);
                }
                const credited = asPositiveRewardAmount(
                  reward.moneyGained ||
                    reward.rewardDelta?.baseIncomeAmount ||
                    0,
                );
                if (credited > 0) {
                  playCoinIncomeFeedback(credited);
                }
              }}
              onExcessApplied={(excess) => {
                const normalized = normalizeV2Excess(excess);
                commitState(
                  applyEconomyV2ExcessDebugToState(stateRef.current, {
                    v2Excess: normalized,
                  }),
                );
                if (normalized.session?.active !== true) {
                  excessFinishGuardRef.current.reset();
                  setMetelkaFinishError(null);
                  return;
                }
                requestMetelkaFinishFromState(normalized);
              }}
            />
            <ExcessCleaningTimer session={game.v2Excess?.session} />
            {metelkaFinishError ? (
              <div
                data-metelka-finish-error="true"
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  bottom: 72,
                  zIndex: 40,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "rgba(30, 10, 10, 0.92)",
                  color: "#f38ba8",
                  fontSize: 12,
                  lineHeight: 1.35,
                }}
              >
                {metelkaFinishError}
                <div style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    data-metelka-finish-retry="true"
                    onClick={() => {
                      setMetelkaFinishError(null);
                      excessFinishGuardRef.current.clearLastError();
                      requestMetelkaFinishFromState(
                        stateRef.current.game.v2Excess,
                      );
                    }}
                    style={{
                      border: "1px solid #f38ba8",
                      background: "transparent",
                      color: "#f38ba8",
                      borderRadius: 6,
                      padding: "4px 8px",
                      cursor: "pointer",
                    }}
                  >
                    Повторить завершение
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
        <MetelkaRewardFloatHost floats={metelkaRewardFloats} />
        {/* Brown soil only for legacy v2 underground scene. */}
        {useUndergroundRootsScene && !useV3RootsUi && (
          <div className="v2-underground-zone" aria-hidden="true">
            <UndergroundSoilArt />
          </div>
        )}
        {/*
          Sky row: flask → energy cells → activity (chest only in tutorial).
          Hidden until the sprout is planted.
        */}
        {useV3RootsUi && sproutPlanted && (
          <div
            className="v3-sky-row"
            data-v3-sky-row="true"
            data-v3-sky-chrome={skyChromeAccent}
            data-v3-sky-hud-closed={skyHudClosed ? "true" : "false"}
            data-v3-sky-vault={viewMode === "vault" ? "true" : "false"}
            data-v3-sky-no-chest={showSkyChest ? "false" : "true"}
            style={
              {
                "--v3-flask-capital": skyChromeAccent,
                "--v3-flask-rim": skyChromeAccent,
                "--v3-flask-ink": skyChromeAccent,
              } as React.CSSProperties
            }
          >
          <motion.div
            className="v3-sky-hud-panel"
            data-v3-sky-hud-panel="true"
            data-v3-sky-warehouse-page={
              viewMode === "warehouse" && warehouseStockOpen ? "stock" : "play"
            }
            initial={false}
            animate={skyHudCloseAnimate(skyHudClosed)}
            transition={SKY_HUD_CLOSE_TRANSITION}
            style={{
              pointerEvents: skyHudClosed ? "none" : undefined,
            }}
          >
          <SkyEconomyCloud />
          {skyObjectTitle ? (
            <p
              className="v3-sky-object-title"
              data-v3-sky-object-title="true"
              data-v3-sky-warehouse-fill-on={
                viewMode === "factory" ||
                shouldShowWarehousePageFill({
                  stockOpen: warehouseStockOpen,
                  capacityGain: warehouseCapacityGain,
                })
                  ? "true"
                  : undefined
              }
            >
              <span>{skyObjectTitle}</span>
              {viewMode === "factory" ? (
                <span
                  className="v3-sky-warehouse-fill-host"
                  data-v3-sky-factory-fill-host="true"
                >
                  <span
                    className="v3-sky-warehouse-fill"
                    data-v3-sky-factory-fill="true"
                    aria-hidden={undefined}
                  >
                    {warehouse.apples}/{factory.maxLoad}
                  </span>
                </span>
              ) : null}
              {viewMode === "warehouse" ? (
                <span
                  className="v3-sky-warehouse-fill-host"
                  data-v3-sky-warehouse-fill-host="true"
                >
                  <span
                    className="v3-sky-warehouse-fill"
                    data-v3-sky-warehouse-fill="true"
                    aria-hidden={
                      shouldShowWarehousePageFill({
                        stockOpen: warehouseStockOpen,
                        capacityGain: warehouseCapacityGain,
                      })
                        ? undefined
                        : true
                    }
                  >
                    {warehouse.used}/{warehouse.capacity}
                  </span>
                  <span className="v3-sky-warehouse-capacity-gain-slot">
                    <AnimatePresence>
                      {warehouseCapacityGain > 0 ? (
                        <motion.div
                          key={`warehouse-cap-gain-${warehouse.capacity}`}
                          className="apple-basket-popup v3-sky-warehouse-capacity-gain"
                          data-v3-sky-warehouse-capacity-gain="true"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.22, ease: "easeOut" }}
                        >
                          <span className="apple-popup-icon" aria-hidden="true">
                            <WarehouseGearIcon size={14} />
                          </span>
                          <span className="apple-popup-label">
                            +{warehouseCapacityGain}
                          </span>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </span>
                </span>
              ) : null}
            </p>
          ) : null}
          {viewMode === "warehouse" ? (
            <button
              type="button"
              className="v3-sky-hud-close-btn v3-sky-warehouse-page-btn"
              data-v3-sky-warehouse-page-btn="true"
              aria-label={
                warehouseStockOpen ? "Назад к активности" : "Склад"
              }
              onClick={() => {
                if (warehouseStockOpen) {
                  clearWarehouseCapacityGain();
                  setWarehouseStockOpen(false);
                  return;
                }
                setWarehouseStockOpen(true);
              }}
            >
              {warehouseStockOpen ? (
                <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <ChevronLeft size={14} strokeWidth={2.25} aria-hidden="true" />
              )}
            </button>
          ) : null}
          <AnimatePresence>
            {viewMode === "warehouse" && warehouseStockOpen ? (
              <motion.div
                key="v3-sky-warehouse-stock"
                className="v3-sky-warehouse-stock"
                data-v3-sky-warehouse-stock="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                <motion.div
                  className="v3-sky-warehouse-stock-page"
                  initial={{ rotateY: 72, opacity: 0 }}
                  animate={{ rotateY: 0, opacity: 1 }}
                  exit={{ rotateY: -72, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    transformPerspective: 640,
                    transformOrigin: "center center",
                  }}
                >
                  <WarehouseBoard
                    warehouse={warehouse}
                    busy={warehouseBusy}
                    onUseGear={() => {
                      void handleUseWarehouseGear();
                    }}
                  />
                </motion.div>
              </motion.div>
            ) : null}
          </AnimatePresence>
          <div
            className="v3-underground-stack"
            data-v3-underground-stack="true"
            data-v3-underground-masked={
              undergroundRootsMasked ? "true" : "false"
            }
          >
            <MotionConfig reducedMotion="never">
            <motion.div
              className="v3-underground-wipe-layer"
              data-v3-underground-wipe="true"
              initial={false}
              animate={undergroundRootsWipeAnimate(undergroundRootsMasked)}
              transition={UNDERGROUND_ROOTS_WIPE_TRANSITION}
              style={{
                pointerEvents: undergroundRootsMasked ? "none" : undefined,
              }}
            >
            <div
              className="v3-root-anchor"
              data-v3-roots-primary="true"
              data-v3-roots-present="true"
              data-anchor-ready="true"
            >
              {viewMode === "vault" ? null : viewMode === "dvorishche" ? (
                <DvorishcheExcessColumn
                  excess={game.v2Excess}
                  reserveSeconds={metelkaReserveSeconds}
                  holdSeconds={excessTransferHoldSeconds}
                  transferring={excessTransferring}
                  elapsedMs={excessLiveElapsedMs}
                  transferEnabled={canTransferDvorishcheExcess({
                    remainingSeconds: dvorishcheColumnRemainingSeconds(
                      game.v2Excess,
                      metelkaReserveSeconds,
                      excessLiveElapsedMs,
                    ),
                    transferring: excessTransferring,
                    cleaning: excessCleaning,
                    busy: actionLoading,
                  })}
                  onTransfer={() => {
                    const excess = stateRef.current.game.v2Excess;
                    const remaining = dvorishcheColumnRemainingSeconds(
                      excess,
                      metelkaReserveSecondsRef.current,
                      excessLiveElapsedMs,
                    );
                    if (
                      !canTransferDvorishcheExcess({
                        remainingSeconds: remaining,
                        transferring: excessTransferring,
                        cleaning: isExcessCleaningMode(excess),
                        busy: actionLoading,
                      })
                    ) {
                      return;
                    }
                    const live = dvorishcheColumnLiveSeconds(
                      excess,
                      excessLiveElapsedMs,
                    );
                    // Always fly `+X с` like Care roots — even under reduced
                    // motion the cream pill still sits above Metelka.
                    setExcessTransferHoldSeconds(remaining);
                    setMetelkaReserveSeconds(live);
                    setMetelkaDisplaySeconds(live);
                    setExcessTransferring(true);
                  }}
                  onTransferComplete={() => {
                    setExcessTransferring(false);
                    setExcessTransferHoldSeconds(0);
                    pulseMetelkaReceive();
                  }}
                />
              ) : (
              <EconomyV3RootSystem
                v3Roots={game.v3Roots}
                visibleKinds={v3VisibleRootKinds(viewMode, tutorialDone)}
                metelkaLocked={excessCleaning}
                transferEnabled={
                  (tutorialDone || isV3TutorialRootStep(tutorialStep)) &&
                  game.v3Roots?.metelkaCycle?.transferLocked !== true &&
                  !excessCleaning
                }
                tutorialHighlightRoot={
                  !tutorialDone ? tutorialHighlightRoot(tutorialStep) : null
                }
                onTransferred={(v3Roots, meta) => {
                  const local = stateRef.current.game.v3Roots;
                  const nextRoots =
                    !tutorialDone && useV3 && local
                      ? mergeTutorialRootsPreserveFill(local, v3Roots)
                      : v3Roots;
                  let nextState = applyEconomyV3RootsToState(
                    stateRef.current,
                    nextRoots,
                  );
                  if (meta?.excess != null) {
                    nextState = {
                      ...nextState,
                      game: {
                        ...nextState.game,
                        v2Excess: normalizeV2Excess(meta.excess),
                      },
                    };
                  }
                  commitState(nextState);
                  // ordinaryFull / shared-pool max may flip excess; refresh SoT.
                  // Skip during tutorial — a stale poll must not snap 10s siblings to 5s.
                  if (
                    tutorialDone &&
                    shouldRefreshV3ExcessAfterTransfer(v3Roots, farmCapital)
                  ) {
                    void syncRootsFromServer();
                  }
                  if (!tutorialDone && useV3) {
                    const transferred =
                      nextRoots.generation?.firstTransferredRoot ??
                      nextRoots.generation?.transferredRoots?.[
                        (nextRoots.generation?.transferredRoots?.length ?? 1) -
                          1
                      ];
                    const kind =
                      (["water", "sun", "fertilizer"] as const).find(
                        (k) => tutorialHighlightRoot(tutorialStep) === k,
                      ) ?? null;
                    if (kind) {
                      setTutorialStep(nextV3TutorialStepAfterRootTransfer(kind));
                    } else if (transferred) {
                      setTutorialStep(
                        nextV3TutorialStepAfterRootTransfer(transferred),
                      );
                    }
                  }
                }}
              />
              )}
            </div>
            {viewMode !== "vault" ? (
            <>
            <div
              ref={capitalFlaskHostRef}
              className={`v3-capital-flask-host${
                flaskGrey ? " v3-capital-flask-host--metelka-frozen" : ""
              }${
                !tutorialDone &&
                !flaskGrey &&
                (Number(viewCapital) || 0) <= 0
                  ? " v3-capital-flask-host--no-capital"
                  : ""
              }${showIncomePopup ? " v3-capital-flask-host--income-flash" : ""}`}
              data-v3-capital-flask-host="true"
              data-capital-metelka-frozen={flaskGrey ? "true" : undefined}
              data-flask-no-capital={
                !tutorialDone && (Number(viewCapital) || 0) <= 0
                  ? "true"
                  : undefined
              }
              data-income-flash={showIncomePopup ? "true" : undefined}
            >
              <CapitalChestUnderRoots
                part="flask"
                capital={viewCapital}
              >
                {/* Excess/grey phase must never keep the tutorial gold wait clock. */}
                {tutorialFillDeadlineMs != null &&
                tutorialTimerKind != null &&
                !flaskGrey ? (
                  <V3TutorialFillTimer
                    deadlineMs={tutorialFillDeadlineMs}
                    kind={tutorialTimerKind}
                    durationMs={
                      tutorialFastFill
                        ? TUTORIAL_V3_FILL_MS
                        : tutorialTimerKind === "wait"
                          ? tutorialWaitMsForCapital(balances.balance)
                          : TUTORIAL_V3_FILL_MS
                    }
                    onFastFillClick={
                      !tutorialFastFillUsed &&
                      tutorialStep === "intro" &&
                      (Number(balances.balance) || 0) > 0 &&
                      nextV3TutorialFillKind(game.v3Roots) != null
                        ? startTutorialFastFill
                        : undefined
                    }
                  />
                ) : (
                  <V3RootWaitTimer
                    v3Roots={game.v3Roots}
                    capital={viewCapital}
                    tutorialDone={tutorialDone}
                    nowMs={now}
                    frozen={flaskFrozen}
                    financialMode={flaskGrey}
                    excessSeconds={Math.max(
                      0,
                      Number(game.v2Excess?.excessSeconds) || 0,
                    )}
                    metelkaReserveSeconds={metelkaReserveSeconds}
                    excessElapsedMs={excessLiveElapsedMs}
                    financialMinting={
                      financialMintingLive || dvorishcheGreyFlaskMinting
                    }
                    handoffDeadlineAtMs={tutorialWaitDeadlineMsRef.current}
                    handoffTotalSeconds={tutorialWaitSecondsForCapital(
                      balances.balance,
                    )}
                    onRefreshState={syncRootsFromServer}
                    onHelpClick={
                      tutorialDone
                        ? () => {
                            setFlaskIncomeHelpTab(
                              resolveFlaskIncomeHelpTone({
                                flaskGrey,
                                treeCapital: Number(viewCapital) || 0,
                              }),
                            );
                            setShowFlaskIncomeHelp(true);
                          }
                        : undefined
                    }
                  />
                )}
              </CapitalChestUnderRoots>
            </div>
            {showSkyChest ? (
            <div
              ref={capitalChestHostRef}
              className={`v3-capital-chest-host${
                flaskGrey ? " v3-capital-chest-host--metelka-frozen" : ""
              }${
                !flaskGrey &&
                (Number(viewCapital) || 0) <= 0
                  ? " v3-capital-chest-host--no-capital"
                  : ""
              }${
                showIncomePopup || coinDropTargetActive
                  ? " v3-capital-chest-host--income-flash"
                  : ""
              }`}
              data-v3-capital-chest-host="true"
              data-capital-metelka-frozen={flaskGrey ? "true" : undefined}
              data-flask-no-capital={
                (Number(viewCapital) || 0) <= 0 ? "true" : undefined
              }
              data-income-flash={showIncomePopup ? "true" : undefined}
            >
              <CapitalChestUnderRoots
                part="chest"
                capital={viewCapital}
                bumpToken={capitalBumpToken}
                dropHighlight={coinDropTargetActive}
                dropHighlightTone={
                  collectingMetelkaCoin ? "stone" : "gold"
                }
              />
            </div>
            ) : null}
            </>
            ) : null}
            </motion.div>
            </MotionConfig>
          </div>
          <div
            className="v3-sky-actions-slot"
            data-v3-sky-actions-slot="true"
            ref={setSkyActionsSlotEl}
          />
          <div
            hidden={viewMode !== "care"}
            className={`v3-sky-apple-progress${
              appleProgressPulse ? " v3-sky-apple-progress--pulse" : ""
            }`}
            data-v3-sky-apple-progress="true"
            aria-hidden={viewMode !== "care" ? true : undefined}
            aria-label={`Прогресс следующего яблока ${appleProgress}%`}
          >
            <div
              className={`v3-sky-apple-progress-fill${
                appleProgressAnimate ? " v3-sky-apple-progress-fill--animate" : ""
              }`}
              style={{ height: `${appleProgress}%` }}
              aria-hidden="true"
            />
            <span className="v3-sky-apple-progress-icon" aria-hidden="true">
              <Apple size={16} strokeWidth={2.25} />
            </span>
          </div>
          <div
            hidden={viewMode !== "warehouse"}
            className="v3-sky-gear-progress-host"
            data-v3-sky-gear-progress-host="true"
            aria-hidden={viewMode !== "warehouse" ? true : undefined}
          >
            <div
              className={`v3-sky-gear-progress${
                gearProgressPulse ? " v3-sky-gear-progress--pulse" : ""
              }`}
              data-v3-sky-gear-progress="true"
              aria-label={`Прогресс следующей шестерёнки ${displayedGearProgress}%`}
            >
              <div
                className={`v3-sky-gear-progress-fill${
                  gearProgressAnimate ? " v3-sky-gear-progress-fill--animate" : ""
                }`}
                style={{
                  height: `${displayedGearProgress}%`,
                }}
                aria-hidden="true"
              />
              <span className="v3-sky-gear-progress-icon" aria-hidden="true">
                <WarehouseGearIcon size={16} />
              </span>
            </div>
            <span className="v3-sky-warehouse-gear-gain-slot">
              <AnimatePresence>
                {warehouseGearGainPopup > 0 ? (
                  <motion.div
                    key={`warehouse-gear-gain-${warehouseGearGainPopup}`}
                    className="apple-basket-popup v3-sky-warehouse-gear-gain"
                    data-v3-sky-warehouse-gear-gain="true"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                  >
                    <span className="apple-popup-icon" aria-hidden="true">
                      <WarehouseGearIcon size={14} />
                    </span>
                    <span className="apple-popup-label">
                      {formatWarehouseGearAwardLabel(warehouseGearGainPopup)}
                    </span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </span>
          </div>
          <div
            hidden={viewMode !== "factory"}
            className="v3-sky-gear-progress-host"
            data-v3-sky-juice-progress-host="true"
            aria-hidden={viewMode !== "factory" ? true : undefined}
          >
            <div
              className={`v3-sky-gear-progress${
                juiceProgressPulse ? " v3-sky-gear-progress--pulse" : ""
              }`}
              data-v3-sky-juice-progress="true"
              aria-label={`Juice Progress ${displayedJuiceProgress}%`}
            >
              <div
                className="v3-sky-gear-progress-fill v3-sky-gear-progress-fill--animate"
                style={{ height: `${displayedJuiceProgress}%` }}
                aria-hidden="true"
              />
              <span className="v3-sky-gear-progress-icon" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  data-factory-juice-icon="true"
                >
                  <path
                    d="M8 3h8M9 3v3h6V3M8.2 6h7.6L17.2 20H6.8z"
                    stroke="currentColor"
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </div>
            <span className="v3-sky-warehouse-gear-gain-slot">
              <AnimatePresence>
                {juiceGainPopup > 0 ? (
                  <motion.div
                    key={`factory-juice-gain-${juiceGainPopup}`}
                    className="apple-basket-popup v3-sky-warehouse-gear-gain"
                    data-v3-sky-factory-juice-gain="true"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                  >
                    <span className="apple-popup-label">
                      {formatFactoryJuiceAwardLabel(juiceGainPopup)}
                    </span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </span>
          </div>
          {tutorialDone && (
            <button
              type="button"
              className="v3-sky-hud-close-btn"
              data-v3-sky-hud-close="true"
              aria-label="Скрыть облако активности"
              onClick={() => setSkyHudClosed(true)}
            >
              <X size={14} strokeWidth={2.25} aria-hidden="true" />
            </button>
          )}
          </motion.div>
          </div>
        )}
        {useV2MockRootsLayer && <EconomyV2MockLayer />}

        {/* Tutorial welcome screen — shown before anything starts */}
        <AnimatePresence>
        {!tutorialDone && tutorialStep === "welcome" && (
          <motion.div
            key="tutorial-welcome"
            className="tutorial-welcome-overlay"
            initial={TUTORIAL_OVERLAY_INITIAL}
            animate={TUTORIAL_OVERLAY_ANIMATE}
            exit={TUTORIAL_OVERLAY_EXIT}
            transition={TUTORIAL_OVERLAY_TRANSITION}
          >
            <motion.div
              className="tutorial-welcome-card"
              initial={TUTORIAL_CARD_INITIAL}
              animate={TUTORIAL_CARD_ANIMATE}
              exit={TUTORIAL_CARD_EXIT}
              transition={TUTORIAL_CARD_TRANSITION}
            >
              <span className="tutorial-welcome-icon" aria-hidden="true">
                <RostokTreeIcon size={56} />
              </span>
              <h3 className="tutorial-welcome-title">Ухаживайте за деревом</h3>
              <div className="tutorial-welcome-steps">
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon" aria-hidden="true">
                    <TreePine size={20} strokeWidth={2.25} color={TUTORIAL_PLAN_ICON_COLORS.plant} />
                  </span>
                  <p className="tutorial-welcome-desc">
                    Посадите росток — пусть дерево появится на поле и пустит корни.
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon tutorial-welcome-flask-icon" aria-hidden="true">
                    <svg width="20" height="20" viewBox="-4 0 88 76" fill="none">
                      <defs>
                        <clipPath id="tutorial-welcome-flask-clip">
                          <rect x="0" y="0" width="80" height="72" />
                        </clipPath>
                        <clipPath id="tutorial-welcome-flask-body">
                          <path d="M6 5 C2 5 2 22 8 42 C14 58 28 66 33 70 C28 74 14 82 8 98 C2 118 2 135 6 135 L74 135 C78 135 78 118 72 98 C66 82 52 74 47 70 C52 66 66 58 72 42 C78 22 78 5 74 5 Z" />
                        </clipPath>
                      </defs>
                      <g clipPath="url(#tutorial-welcome-flask-clip)">
                        <path
                          d="M6 5 C2 5 2 22 8 42 C14 58 28 66 33 70 C28 74 14 82 8 98 C2 118 2 135 6 135 L74 135 C78 135 78 118 72 98 C66 82 52 74 47 70 C52 66 66 58 72 42 C78 22 78 5 74 5 Z"
                          fill="#fff8ec"
                        />
                        <g clipPath="url(#tutorial-welcome-flask-body)">
                          <rect
                            x="0"
                            y="38"
                            width="80"
                            height="40"
                            fill="rgba(180, 83, 58, 0.42)"
                          />
                        </g>
                        <path
                          d="M6 5 C2 5 2 22 8 42 C14 58 28 66 33 70 C28 74 14 82 8 98 C2 118 2 135 6 135 L74 135 C78 135 78 118 72 98 C66 82 52 74 47 70 C52 66 66 58 72 42 C78 22 78 5 74 5 Z"
                          fill="none"
                          stroke={TUTORIAL_PLAN_ICON_COLORS.energyBase}
                          strokeWidth="3.2"
                          strokeLinejoin="round"
                        />
                      </g>
                      <path
                        d="M40 16 L35 32 H42 L37 50 L49 28 H42 Z"
                        fill="none"
                        stroke={TUTORIAL_PLAN_ICON_COLORS.energyBase}
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <p className="tutorial-welcome-desc">
                    {"Красная колба — базовое время: энергия копится и\u00A0без\u00A0капитала."}
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon tutorial-welcome-vault-icon" aria-hidden="true">
                    <svg width="20" height="20" viewBox="6 10 44 40" fill="none">
                      <rect x="8" y="12" width="40" height="34" rx="6" fill="rgba(255,248,236,0.92)" stroke={TUTORIAL_PLAN_ICON_COLORS.vault} strokeWidth="1.6" />
                      <rect x="12" y="16" width="32" height="26" rx="4" fill="rgba(201,146,10,0.42)" stroke={TUTORIAL_PLAN_ICON_COLORS.vault} strokeWidth="1.1" />
                      <circle cx="28" cy="29" r="7.5" fill="rgba(255,248,236,0.92)" stroke={TUTORIAL_PLAN_ICON_COLORS.vault} strokeWidth="1.4" />
                      <circle cx="28" cy="29" r="2.2" fill={TUTORIAL_PLAN_ICON_COLORS.vault} />
                    </svg>
                  </span>
                  <p className="tutorial-welcome-desc">
                    {"Перенесите капитал из\u00A0сейфа в\u00A0сундук дерева — так энергия формируется быстрее."}
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon" aria-hidden="true">
                    <Clock size={20} strokeWidth={2.25} color={TUTORIAL_PLAN_ICON_COLORS.wait} />
                  </span>
                  <p className="tutorial-welcome-desc">
                    {"Дождитесь, пока в\u00A0корнях созреет энергия."}
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon" aria-hidden="true">
                    <Zap size={20} strokeWidth={2.25} color={TUTORIAL_PLAN_ICON_COLORS.energy} />
                  </span>
                  <p className="tutorial-welcome-desc">
                    {"Соберите энергию из\u00A0корней, когда они будут готовы."}
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon tutorial-welcome-step-icon--trio" aria-hidden="true">
                    <Droplets size={14} strokeWidth={2.25} color={V3_ACTIVITY_ACCENT_COLORS.water} />
                    <Sun size={14} strokeWidth={2.25} color={V3_ACTIVITY_ACCENT_COLORS.sun} />
                    <FertilizerIcon size={14} filled={false} color={V3_ACTIVITY_ACCENT_COLORS.fertilizer} />
                  </span>
                  <p className="tutorial-welcome-desc">
                    Пройдите активности — полив, свет и удобрение.
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon" aria-hidden="true">
                    <Shovel size={20} strokeWidth={2.25} color={TUTORIAL_PLAN_ICON_COLORS.care} />
                  </span>
                  <p className="tutorial-welcome-desc">
                    Завершите уход за деревом и закрепите результат.
                  </p>
                </div>
                <div className="tutorial-welcome-step">
                  <span className="tutorial-welcome-step-icon" aria-hidden="true">
                    <Gift size={20} strokeWidth={2.25} color={TUTORIAL_PLAN_ICON_COLORS.reward} />
                  </span>
                  <p className="tutorial-welcome-desc">
                    Заберите награды — урожай и доход с вашего капитала.
                  </p>
                </div>
              </div>
              <button
                className="tutorial-welcome-btn"
                onClick={() => {
                  // Fresh plant/capital beat — never resume a previous life's 12:00 wait.
                  dropStaleTutorialWaitClock();
                  setTutorialTimerKind(null);
                  setTutorialFillDeadlineMs(null);
                  setTutorialStep(tutorialStepAfterWelcome(useV3));
                }}
              >
                Начать обучение
              </button>
            </motion.div>
          </motion.div>
        )}
        </AnimatePresence>

        {/* Tutorial step overlay — shown between minigames / root steps */}
        {!tutorialDone && (() => {
          // After plant: let the tree + roots play before the next card.
          const hideForPlantReveal =
            tutorialStep === "plant-sprout" && sproutPlanted;
          const v3Recommended =
            useV3 && tutorialStep === "v3-activities-intro"
              ? tutorialRecommendedV3Activity(
                  getV3CareActivitiesCompleted(game.v3Roots),
                )
              : null;
          const v3Cfg = useV3
            ? v3TutorialOverlayConfig(tutorialStep, {
                recommendedActivity: v3Recommended,
                capitalTransferPhase:
                  tutorialStep === "capital-transfer"
                    ? capitalTransferPhase
                    : undefined,
                tutorialFastFillArmed:
                  tutorialFastFill || tutorialFastFillUsed,
              })
            : null;
          const legacyCfg =
            !useV3 &&
            (tutorialStep === "intro" ||
              tutorialStep === "sun-intro" ||
              tutorialStep === "fertilizer-intro")
              ? tutorialStep === "intro"
                ? {
                    icon: "water" as const,
                    text: "Нужно ухаживать\nза деревом",
                    hint: "Нажмите на кнопку 💧",
                    accent: V3_ACTIVITY_ACCENT_COLORS.water,
                  }
                : tutorialStep === "sun-intro"
                ? {
                    icon: "sun" as const,
                    text: "Теперь добавьте\nсолнечного света!",
                    hint: "Нажмите на кнопку ☀️",
                    accent: V3_ACTIVITY_ACCENT_COLORS.sun,
                  }
                : {
                    icon: "fertilizer" as const,
                    text: "Собирай гранулы\nв ряд!",
                    hint: "Нажмите на кнопку удобрения",
                    accent: V3_ACTIVITY_ACCENT_COLORS.fertilizer,
                  }
              : null;
          const cfg = hideForPlantReveal ? null : (v3Cfg ?? legacyCfg);
          const overlayKey = cfg
            ? v3TutorialOverlayPresenceKey(
                tutorialStep,
                cfg,
                tutorialStep === "capital-transfer"
                  ? capitalTransferPhase
                  : "",
              )
            : "none";
          return (
            <AnimatePresence mode="wait">
            {cfg ? (
            <motion.div
              key={overlayKey}
              className="tutorial-intro-overlay"
              initial={TUTORIAL_OVERLAY_INITIAL}
              animate={TUTORIAL_OVERLAY_ANIMATE}
              exit={TUTORIAL_OVERLAY_EXIT}
              transition={TUTORIAL_OVERLAY_TRANSITION}
            >
              <motion.div
                className="tutorial-intro-card"
                style={{ ["--tutorial-accent" as string]: cfg.accent }}
                data-tutorial-accent={cfg.accent}
                initial={TUTORIAL_CARD_INITIAL}
                animate={TUTORIAL_CARD_ANIMATE}
                exit={TUTORIAL_CARD_EXIT}
                transition={TUTORIAL_CARD_TRANSITION}
              >
                <span className="tutorial-intro-tree" aria-hidden="true">
                  {cfg.icon === "fertilizer" ? (
                    <FertilizerIcon size={48} color={cfg.accent} filled={false} />
                  ) : cfg.icon === "sun" ? (
                    <Sun size={48} strokeWidth={2.25} color={cfg.accent} />
                  ) : cfg.icon === "wait" ? (
                    <Clock size={48} strokeWidth={2.25} color={cfg.accent} />
                  ) : cfg.icon === "energy" ? (
                    <Zap size={48} strokeWidth={2.25} color={cfg.accent} />
                  ) : cfg.icon === "plant" ? (
                    <TreePine size={48} strokeWidth={2.25} color={cfg.accent} />
                  ) : cfg.icon === "vault" ? (
                    <span className="tutorial-intro-vault-icon" aria-hidden="true">
                      <svg width="48" height="48" viewBox="0 0 56 56" fill="none">
                        <rect x="8" y="12" width="40" height="34" rx="6" fill="rgba(255,248,236,0.92)" stroke={cfg.accent} strokeWidth="1.6" />
                        <rect x="12" y="16" width="32" height="26" rx="4" fill="rgba(201,146,10,0.42)" stroke={cfg.accent} strokeWidth="1.1" />
                        <circle cx="28" cy="29" r="7.5" fill="rgba(255,248,236,0.92)" stroke={cfg.accent} strokeWidth="1.4" />
                        <circle cx="28" cy="29" r="2.2" fill={cfg.accent} />
                      </svg>
                    </span>
                  ) : cfg.icon === "reward" ? (
                    <Gift size={48} strokeWidth={2.25} color={cfg.accent} />
                  ) : cfg.icon === "care" ? (
                    <Shovel size={48} strokeWidth={2.25} color={cfg.accent} />
                  ) : (
                    <Droplets size={48} strokeWidth={2.25} color={cfg.accent} />
                  )}
                </span>
                <p className="tutorial-intro-text">{cfg.text}</p>
                {cfg.hint ? (
                  <span className="tutorial-intro-hint">{cfg.hint}</span>
                ) : null}
                {tutorialStep === "capital-transfer" &&
                capitalTransferPhase === "energy-explain" ? (
                  <button
                    type="button"
                    className="tutorial-intro-next"
                    data-testid="tutorial-energy-explain-next"
                    aria-label="Дальше"
                    onClick={() => setCapitalTransferPhase("drag-vault")}
                  >
                    <ChevronDown size={28} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                ) : null}
              </motion.div>
            </motion.div>
            ) : null}
            </AnimatePresence>
          );
        })()}

        {/* Tutorial "complete" card — fades out when care button is pressed */}
        <AnimatePresence>
          {!tutorialDone && showTutorialCompletionCard && (
            <motion.div
              className="tutorial-intro-overlay"
              key="tutorial-complete-card"
              initial={TUTORIAL_OVERLAY_INITIAL}
              animate={TUTORIAL_OVERLAY_ANIMATE}
              exit={TUTORIAL_OVERLAY_EXIT}
              transition={TUTORIAL_OVERLAY_TRANSITION}
            >
              <motion.div
                className="tutorial-intro-card"
                initial={TUTORIAL_CARD_INITIAL}
                animate={TUTORIAL_CARD_ANIMATE}
                exit={TUTORIAL_CARD_EXIT}
                transition={TUTORIAL_CARD_TRANSITION}
                style={{
                  ["--tutorial-accent" as string]: V3_TUTORIAL_CARE_OVERLAY.accent,
                }}
                data-tutorial-accent={V3_TUTORIAL_CARE_OVERLAY.accent}
              >
                <span className="tutorial-intro-tree" aria-hidden="true">
                  <Shovel
                    size={48}
                    strokeWidth={2.25}
                    color={V3_TUTORIAL_CARE_OVERLAY.accent}
                  />
                </span>
                <p className="tutorial-intro-text">{V3_TUTORIAL_CARE_OVERLAY.text}</p>
                <span className="tutorial-intro-hint">
                  {V3_TUTORIAL_CARE_OVERLAY.hint}
                </span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tutorial: collect reward — same layout as water/sun/fertilizer intros */}
        <AnimatePresence>
          {!tutorialDone && tutorialShowAppleBadge && showApples && (
            <motion.div
              className="tutorial-intro-overlay"
              key="tutorial-collect-hint"
              data-tutorial-collect-hint="true"
              initial={TUTORIAL_OVERLAY_INITIAL}
              animate={TUTORIAL_OVERLAY_ANIMATE}
              exit={TUTORIAL_OVERLAY_EXIT}
              transition={TUTORIAL_OVERLAY_TRANSITION}
            >
              <motion.div
                className="tutorial-intro-card"
                style={{
                  ["--tutorial-accent" as string]: V3_TUTORIAL_REWARD_OVERLAY.accent,
                }}
                data-tutorial-accent={V3_TUTORIAL_REWARD_OVERLAY.accent}
                initial={TUTORIAL_CARD_INITIAL}
                animate={TUTORIAL_CARD_ANIMATE}
                exit={TUTORIAL_CARD_EXIT}
                transition={TUTORIAL_CARD_TRANSITION}
              >
                <span className="tutorial-intro-tree" aria-hidden="true">
                  <Gift
                    size={48}
                    strokeWidth={2.25}
                    color={V3_TUTORIAL_REWARD_OVERLAY.accent}
                  />
                </span>
                <p className="tutorial-intro-text">{V3_TUTORIAL_REWARD_OVERLAY.text}</p>
                <span className="tutorial-intro-hint">
                  {V3_TUTORIAL_REWARD_OVERLAY.hint}
                </span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tutorial completion congratulations window */}
        <AnimatePresence>
          {showTutorialComplete && (
            <motion.div
              className="tutorial-complete-overlay"
              initial={TUTORIAL_OVERLAY_INITIAL}
              animate={TUTORIAL_OVERLAY_ANIMATE}
              exit={TUTORIAL_OVERLAY_EXIT}
              transition={TUTORIAL_OVERLAY_TRANSITION}
            >
              <motion.div
                className="tutorial-complete-card"
                initial={{ opacity: 0, scale: 0.82, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.88, y: 16 }}
                transition={{ type: "spring", stiffness: 300, damping: 26, delay: 0.05 }}
              >
                <button className="tutorial-complete-close" onClick={handleTutorialDismiss}>✕</button>
                <span className="tutorial-complete-icon" aria-hidden="true">
                  <RostokTreeIcon size={56} />
                </span>
                <h3 className="tutorial-complete-title">Обучение пройдено!</h3>
                <p className="tutorial-complete-desc">Ухаживайте за деревом каждый день — оно будет расти, а ваш вклад приносить доход.</p>
                <button className="tutorial-welcome-btn" onClick={handleTutorialDismiss}>Начать играть</button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {floaters.map(fl => (
          <div
            key={fl.id}
            className={`game-floater${fl.big ? " game-floater-big" : ""}${fl.gold ? " game-floater-gold" : ""}`}
            style={{ left: fl.x, top: fl.y }}
          >
            {fl.label}
          </div>
        ))}

        <AnimatePresence>
          {levelUpData && (
            <LevelUpAnimation
              newLevel={levelUpData.level}
              onComplete={() => setLevelUpData(null)}
            />
          )}
        </AnimatePresence>

        <div
          className={`game-tree-wrap${showGrowthAnim ? " tree-growing" : ""}${
            !sproutPlanted ? " game-tree-wrap--no-sprout" : ""
          }`}
          data-tree-stage={currentStage}
          data-sprout-planted={sproutPlanted ? "true" : "false"}
          {...fieldIsoHostAttrs("tree")}
        >
          <IsoAnchorMarker objectId="tree" />
          {!sproutPlanted && !tutorialDone && tutorialStep === "plant-sprout" ? (
            <button
              type="button"
              className="tutorial-plant-pad"
              data-tutorial-plant-pad="true"
              aria-label="Посадите росток"
              disabled={plantSproutBusy}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void handlePlantSprout();
              }}
            >
              <span className="tutorial-plant-pad-oval" aria-hidden="true" />
            </button>
          ) : null}
          {sproutPlanted ? (
          <motion.div
            className="tree-sprout-rise"
            data-sprout-rising={sproutRising ? "true" : "false"}
            initial={sproutRising ? SPROUT_PLANT_RISE_HIDDEN : false}
            animate={sproutPlantRiseAnimate(sproutRising)}
            transition={
              sproutRising ? SPROUT_PLANT_RISE_TRANSITION : { duration: 0 }
            }
            onAnimationComplete={() => setSproutRising(false)}
            style={{ display: "inline-block" }}
          >
          <motion.div animate={treeControls} style={{ display: "inline-block" }}>
            <button
              type="button"
              className={`tree-wrapper${tutorialDone ? " tree-wrapper--hit" : " tree-wrapper--tutorial-locked"}`}
              data-tree-hud-hit={tutorialDone ? "true" : "false"}
              data-tree-tutorial-locked={tutorialDone ? undefined : "true"}
              aria-label="Ряд активности"
              aria-disabled={tutorialDone ? undefined : true}
              onClick={() => {
                if (!tutorialDone) return;
                if (showApples || metelkaCoinVisible) return;
                if (excessCleaning) return;
                enterFieldMode("care");
              }}
            >
              {/* Sync crossfade in a fixed box — no mode=wait empty trunk. */}
              <div className="tree-stage-swap" data-tree-stage-swap="true">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={currentStage}
                    className="tree-stage-layer"
                    initial={{ scale: 0.94, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 1.04, opacity: 0 }}
                    transition={{
                      duration: TREE_STAGE_CROSSFADE_S,
                      ease: "easeInOut",
                    }}
                  >
                    <AppleTreeStage1Art />
                  </motion.div>
                </AnimatePresence>
              </div>
              {tutorialDone ? (
                <FieldObjectCapital amount={farmCapital.tree} />
              ) : null}
            </button>
          </motion.div>
          </motion.div>
          ) : null}
          {/* 8G: exclusive roots — v3 mounts beside underground (above); fallback → RootEnergyLayer only. */}
          {!useV3RootsUi &&
            ENABLE_ECONOMY_V2_ROOT_COLLECTION && (
              <MotionConfig reducedMotion="never">
              <motion.div
                className="v2-root-layer-wipe"
                data-v2-roots-masked={
                  undergroundRootsMasked ? "true" : "false"
                }
                initial={false}
                animate={undergroundRootsWipeAnimate(undergroundRootsMasked)}
                transition={UNDERGROUND_ROOTS_WIPE_TRANSITION}
                style={{
                  pointerEvents: undergroundRootsMasked ? "none" : undefined,
                }}
              >
                <RootEnergyLayer
                  roots={game.v2Roots}
                  energySeconds={Number(game.v2EnergySeconds) || 0}
                  capital={balances.balance}
                  tutorialDone={tutorialDone}
                  hideEnergyTimer={excessCleaning}
                  onRootsChange={(roots, energySeconds) => {
                    commitState({
                      ...stateRef.current,
                      game: {
                        ...stateRef.current.game,
                        v2Roots: roots,
                        v2EnergySeconds: energySeconds,
                      },
                    });
                  }}
                  onRefreshState={recoverCareFromServer}
                  onError={(msg) => setCareSyncError(msg)}
                />
              </motion.div>
              </MotionConfig>
            )}
          {activeAnim === "sun" && (
            <div className="tree-anim-layer">
              <div className="light-glow" />
              <div className="light-rays" />
            </div>
          )}
          <AnimatePresence>
            {showApples && rewardCoinHost !== "warehouse" && (
              <div
                className={`tree-apples-overlay tree-apples-overlay-active${rewardCollecting ? " tree-apples-overlay--collecting" : ""}`}
                style={{ width: STAGE_DIMS[currentStage][0], height: STAGE_DIMS[currentStage][1] }}
              >
                <div
                  className="tree-reward-coin-slot"
                  data-tree-reward-slot="true"
                  style={{
                    left: `${APPLE_POSITIONS[currentStage][3][0]}%`,
                    top: `${APPLE_POSITIONS[currentStage][3][1]}%`,
                  }}
                >
                <AnimatePresence>
                  {Array.from({ length: appleCount }, (_, i) => {
                    if (collectedAppleIndices.includes(i)) return null;
                    const isCoin =
                      rewardWaveHasIncomeCoinRef.current &&
                      i === appleCount - 1;
                    const redCount = rewardWaveHasIncomeCoinRef.current
                      ? Math.max(0, appleCount - 1)
                      : appleCount;
                    const paired =
                      redCount > 0 && rewardWaveHasIncomeCoinRef.current;
                    const baseR = CARE_REWARD_TOKEN_RADIUS;
                    const r = isCoin ? Math.round(baseR * 1.15) : baseR;
                    const pos = warehouseRewardTokenOffset({
                      kind: isCoin ? "coin" : "apple",
                      paired,
                      radius: r,
                      appleIndex: isCoin ? 0 : i,
                    });
                    return (
                      <motion.div
                        key={i}
                        role="button"
                        tabIndex={0}
                        aria-label={isCoin ? "Собрать монетку дохода" : "Собрать яблоко"}
                        className={`tree-apple tree-apple-pending${isCoin ? " tree-apple-coin" : ""}`}
                        whileTap={{ scale: 1.12 }}
                        onClick={() => handleAppleClick(i)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleAppleClick(i);
                          }
                        }}
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        custom={{
                          manual: flyingAppleIndices.includes(i),
                          coin: isCoin,
                        }}
                        variants={{
                          // Apple → basket (left of tree, right of bush); coin → chest.
                          exit: ({
                            manual,
                            coin,
                          }: {
                            manual: boolean;
                            coin: boolean;
                          }) =>
                            manual
                              ? coin
                                ? {
                                    opacity: 0,
                                    scale: 0.2,
                                    y: 120,
                                    x: 0,
                                    transition: { duration: 0.42, ease: "easeIn" },
                                  }
                                : {
                                    opacity: 0,
                                    scale: 0.25,
                                    y: 90,
                                    x: -22,
                                    transition: { duration: 0.38, ease: "easeIn" },
                                  }
                              : { opacity: 0, scale: 0, transition: { duration: 0.22 } },
                        }}
                        exit="exit"
                        transition={{ delay: i * 0.35, duration: 0.5, type: "spring", stiffness: 220, damping: 15 }}
                        style={{
                          width: r * 2,
                          height: r * 2,
                          left: pos.left,
                          top: pos.top,
                          marginLeft: pos.marginLeft,
                          marginTop: pos.topMargin,
                        }}
                      >
                        <TreeRewardToken kind={isCoin ? "coin" : "apple"} />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                </div>
              </div>
            )}
          </AnimatePresence>

          {/* Above canopy: +N мм — gap follows STAGE_DIMS per stage. */}
          {showMmPopup && mmPopupAmount > 0 && (
            <div
              className="growth-side-host"
              data-growth-side-host="true"
              data-growth-above-stage={currentStage}
              style={
                {
                  ["--growth-above-bottom" as string]: `${growthAboveHostBottomPx(currentStage)}px`,
                } as CSSProperties
              }
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key="growth-mm-accrual"
                  className="growth-timer-row growth-mm-accrual"
                  data-tree-growth-mm-popup="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <span className="growth-timer-leaf" aria-hidden="true">
                    <TreePine size={13} strokeWidth={2.2} fill="currentColor" />
                  </span>
                  <span className="growth-mm-accrual-label growth-timer-time">
                    +{mmPopupAmount} мм
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>


        {/* Before sprout is planted: no Care activity trio on the soil band. */}
        {sproutPlanted ? (
        <SessionActionsPortal
          target={skyActionsSlotEl}
          passthrough={!useV3RootsUi}
        >
        <div
          className={`session-actions-wrap${
            excessCleaning ? " session-actions-wrap--cleaning" : ""
          }`}
          data-session-actions-cleaning={excessCleaning ? "true" : undefined}
        >
        <MotionConfig reducedMotion="never">
        <motion.div
          className="session-actions-wipe-layer"
          data-session-actions-wipe={useV3RootsUi ? "true" : undefined}
          initial={false}
          animate={
            useV3RootsUi
              ? undergroundRootsWipeAnimate(undergroundRootsMasked)
              : { opacity: 1, clipPath: "none" }
          }
          transition={UNDERGROUND_ROOTS_WIPE_TRANSITION}
          style={{
            pointerEvents:
              useV3RootsUi && undergroundRootsMasked ? "none" : undefined,
          }}
        >
        {careSyncError && (tutorialDone || showCareShovelUi) && (
          <div className="v2-care-sync-error" role="alert">
            <span>{careSyncError}</span>
            {pendingActivitySync && (
              <button
                type="button"
                className="v2-care-sync-retry"
                disabled={actionLoading}
                onClick={() => void retryPendingCareSync()}
              >
                Повторить синхронизацию
              </button>
            )}
            <button
              type="button"
              className="v2-care-sync-retry"
              disabled={actionLoading}
              onClick={() => {
                setCareSyncError(null);
                void recoverCareFromServer();
              }}
            >
              Обновить
            </button>
          </div>
        )}

        {viewMode === "vault" ? (
          <div className="session-actions farm-capital-host">
            <FarmCapitalBoard
              capital={farmCapital}
              busy={farmCapitalBusy}
              onAssign={(input) => {
                void handleFarmCapitalAssign(input);
              }}
            />
          </div>
        ) : shouldMountCareReadyRow({
          dvorishcheMode: viewMode === "dvorishche",
          warehouseMode: viewMode === "warehouse",
          factoryMode: viewMode === "factory",
          vaultMode: false,
          sessionUiActive,
          showCompletionStage,
          showRewards,
          showSpentActivityGhost,
          showCareShovelUi,
          v3ServerWantsCareShovel,
          tutorialCompleteStep: tutorialStep === "complete",
          keepV3ActivityRowForShovel: useV3,
        }) ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={activitiesLocked ? "cooldown" : "ready"}
              className="session-actions"
              // No opacity fade-in — after income hold, a 0→1 flash looked like
              // inactive cubes blinking active.
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <CareActionsRow
                excess={game.v2Excess}
                v3Roots={game.v3Roots}
                careActivitiesLocked={activitiesLocked && tutorialDone}
                careBlocksMetelka={metelkaBlockedByCare}
                dvorishcheMode={viewMode === "dvorishche"}
                warehouseMode={viewMode === "warehouse"}
                factoryMode={viewMode === "factory"}
                metelkaDisabled={
                  !canPressDvorishcheMetelka({
                    metelkaReserveSeconds,
                    careBlocksMetelka: metelkaBlockedByCare,
                    transferring: excessTransferring,
                    busy: actionLoading,
                  })
                }
                metelkaFilled={metelkaDisplaySeconds >= 1}
                metelkaReserveSeconds={
                  excessCleaning ? 0 : metelkaDisplaySeconds
                }
                onMetelkaClick={() => void handleStartMetelka()}
                metelkaShovelPending={metelkaAsShovel}
                onMetelkaShovelClick={() => confirmMetelkaShovel()}
                resultContinueBusy={excessAckBusy}
                onResultContinue={() => void handleAcknowledgeExcessResult()}
              >
                {([
                  { key: "water" as const, label: "Вода", color: V3_ACTIVITY_ACCENT_COLORS.water },
                  { key: "sun" as const, label: "Свет", color: V3_ACTIVITY_ACCENT_COLORS.sun },
                  { key: "fertilizer" as const, label: v3ActivityButtonLabel("fertilizer", viewMode), color: V3_ACTIVITY_ACCENT_COLORS.fertilizer },
                ])
                  .filter((btn) =>
                    v3VisibleActivityKinds(viewMode, tutorialDone).includes(
                      btn.key,
                    ),
                  )
                  .map(btn => {
                  // Legacy tutorial: one forced button. V3: free order after roots —
                  // pulse is recommendation only and never strips onClick/disabled.
                  const v3Completed = useV3
                    ? getV3CareActivitiesCompleted(game.v3Roots)
                    : null;
                  // Welcome / plant / capital: activities stay grey.
                  const tutorialActivitiesLocked =
                    useV3 &&
                    isV3TutorialActivitiesInteractionLocked(
                      tutorialStep,
                      tutorialDone,
                    );
                  const activitiesInteractionLocked = tutorialActivitiesLocked;
                  // After «Уход» claim: mute this field's button — never split to trio.
                  const v3PostCareMute =
                    useV3 &&
                    (careClicked ||
                      showActivityGhost ||
                      tutorialActivitiesExhausted);
                  const v3ActivityAsShovel =
                    useV3 && !v3PostCareMute && v3ShovelKind === btn.key;
                  // Pulse recommended Care button (tutorial + live after roots).
                  // Activity-as-shovel: pulse «Уход», not a sibling activity.
                  // Never during Metelka cleaning — the row shows Metelka only.
                  const v3RecommendBtn =
                    useV3 &&
                    !v3PostCareMute &&
                    !excessCleaning &&
                    v3Completed != null &&
                    !activitiesInteractionLocked &&
                    (tutorialDone || isV3TutorialLiveCareStep(tutorialStep))
                      ? v3ShovelKind
                        ? v3ShovelKind
                        : !areAllV3CareActivitiesCompleted(v3Completed)
                          ? tutorialRecommendedV3Activity(v3Completed)
                          : null
                      : null;
                  const tutorialActiveBtn =
                    useV3
                      ? v3RecommendBtn
                      : tutorialStep === "intro"
                        ? "water"
                        : tutorialStep === "sun-intro"
                          ? "sun"
                          : tutorialStep === "fertilizer-intro"
                            ? "fertilizer"
                            : null;
                  const isTutorialPhase =
                    !tutorialDone && !useV3 && tutorialActiveBtn !== null;
                  const isPulsing =
                    tutorialActiveBtn != null &&
                    btn.key === tutorialActiveBtn &&
                    !activitiesInteractionLocked;
                  // v3: after roots, all playable activities stay clickable (no sibling suppress).
                  const isSuppressed =
                    activitiesInteractionLocked ||
                    (!useV3 && isTutorialPhase && btn.key !== tutorialActiveBtn);
                  // Legacy tutorial required step still needs real reserve (no fake unlock).
                  const tutorialRequiresThis =
                    !useV3 && isTutorialPhase && isPulsing;
                  const btnLockedByGameRules = !tutorialRequiresThis && activitiesLocked;
                  // Always resolve from server snapshot when v3 is on (incl. welcome).
                  const v3Card =
                    useV3ActivityCards && game.v3Roots
                      ? resolveV3ActivityCard(btn.key, game.v3Roots)
                      : null;
                  const metelkaBlocksCare = careBlockedByMetelka({
                    excess: game.v2Excess,
                    v3Roots: game.v3Roots,
                  });
                  const v3CanStart =
                    !activitiesInteractionLocked &&
                    !metelkaBlocksCare &&
                    v3Card != null &&
                    game.v3Roots != null &&
                    canStartV3CareActivity({
                      activity: btn.key,
                      v3Roots: game.v3Roots,
                      excess: game.v2Excess,
                      busy: v3CareBusy || actionLoading || !!v3PendingAck,
                      tutorialDone,
                      warehouseApples: warehouse.apples,
                    });
                  const v3FillPct =
                    btn.key === "water"
                      ? waterResultPct
                      : btn.key === "sun"
                        ? lightResultPct
                        : fertilizerResultPct;
                  const v3SkillFillPct = resolveActivitySkillFillPercent({
                    localPct: v3FillPct,
                    cycleSkill:
                      game.v3Roots?.careCycle?.activities?.[btn.key]?.skill,
                  });
                  const v3ResultPending =
                    v3PendingAck === btn.key ||
                    v3PendingFinish?.activity === btn.key;
                  // Result overlay only while this activity is pending ack/finish
                  // or marked completed — never from stale pct after a new fill.
                  const v3ShowResultFill =
                    v3Card != null &&
                    v3SkillFillPct != null &&
                    (v3Card.uiState === "completed" || v3ResultPending);
                  const v3ShowFill = v3ShowResultFill;
                  const v3DisplayPct = v3ResultPending
                    ? displayFillHeights[btn.key]
                    : (v3SkillFillPct ?? 0);
                  // Metelka lock must not grey Care buttons while Care holds the
                  // row (mid-cycle / «Уход»). When Metelka owns the row, children
                  // are not mounted anyway.
                  // Visual chrome: playable cards keep bright --ac accents.
                  // cards keep bright --ac accents; tutorial/root gates only
                  // block clicks via activitiesInteractionLocked / canStart.
                  // Empty (0 с) cards stay cream-locked; 10 с show activity color.
                  const v3VisuallyLocked = useV3
                    ? v3PostCareMute ||
                      isV3ActivityButtonVisuallyLocked(v3Card, false)
                    : false;
                  const v3Themed =
                    useV3 &&
                    !v3PostCareMute &&
                    shouldThemeV3ActivityButton(v3Card);
                  const activityChrome = v3ActivityChromeVars(btn.key);
                  const allowLegacyStart = mayStartLegacyCareFromActivityCard({
                    previewEnabled: SHOW_ECONOMY_V3_ROOTS_PREVIEW,
                    v3Roots: game.v3Roots,
                    tutorialOverride: !useV3 && tutorialRequiresThis,
                  });
                  const icon =
                    btn.key === "water" ? (
                      <Droplets size={16} strokeWidth={2.25} />
                    ) : btn.key === "sun" ? (
                      <Sun size={16} strokeWidth={2.25} />
                    ) : (
                      fertilizerBtnIcon(16)
                    );
                  const activityDisabled =
                    v3PostCareMute ||
                    isSuppressed ||
                    actionLoading ||
                    v3CareBusy ||
                    activitiesInteractionLocked ||
                    (v3Card
                      ? !(
                          v3CanStart ||
                          v3PendingFinish?.activity === btn.key ||
                          v3PendingAck === btn.key
                        )
                      : btnLockedByGameRules);
                  if (v3ActivityAsShovel) {
                    const shovelFill = v3SkillFillPct ?? v3DisplayPct;
                    const shovelBusy =
                      careClicked ||
                      v3CareBusy ||
                      actionLoading ||
                      (btn.key === "sun" &&
                        isV3CareSessionBlocking(game.v3Roots));
                    return (
                      <button
                        key={`${btn.key}-shovel`}
                        type="button"
                        className={`action-btn-bank action-btn-bank--v3-reserve care-btn${
                          careClicked ? " care-btn-clicked" : ""
                        }`}
                        data-care-shovel="true"
                        data-care-activity={btn.key}
                        style={activityChrome as React.CSSProperties}
                        disabled={shovelBusy}
                        onClick={
                          shovelBusy
                            ? undefined
                            : () => {
                                pressCareShovelRef.current();
                              }
                        }
                      >
                        {shovelFill > 0 && !careClicked ? (
                          <div
                            className="action-btn-fill"
                            style={
                              {
                                height: `${shovelFill}%`,
                                background: activityChrome["--ac-wash"],
                              } as React.CSSProperties
                            }
                          />
                        ) : null}
                        <div className="action-btn-content">
                          <Shovel size={16} strokeWidth={2.25} />
                        </div>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={btn.key}
                      className={`action-btn-bank${isPulsing && v3Themed ? " tutorial-water-pulse" : ""}${
                        v3Card?.uiState === "completed" || v3ShowResultFill
                          ? " action-btn-done"
                          : ""
                      }${v3Card ? " action-btn-bank--v3-reserve" : ""}${
                        v3VisuallyLocked ? " action-btn-bank--v3-locked" : ""
                      }`}
                      style={
                        v3Themed ||
                        (!useV3 && !isSuppressed && !btnLockedByGameRules)
                          ? (activityChrome as React.CSSProperties)
                          : v3Card
                            ? ({
                                "--ac-wash": activityChrome["--ac-wash"],
                              } as React.CSSProperties)
                            : undefined
                      }
                      onClick={
                        activitiesInteractionLocked || activityDisabled
                          ? undefined
                          : useV3 || v3Card
                          ? v3CanStart
                            ? () => {
                                void handleStartV3CareActivity(btn.key);
                                if (!tutorialDone && useV3) {
                                  if (btn.key === "water") setTutorialStep("water");
                                  if (btn.key === "sun") setTutorialStep("sun");
                                  if (btn.key === "fertilizer") {
                                    setTutorialStep("fertilizer");
                                  }
                                }
                              }
                            : v3PendingFinish?.activity === btn.key
                              ? () => {
                                  void finishV3CareActivityWithSkill(
                                    v3PendingFinish.activity,
                                    v3PendingFinish.skill,
                                    v3PendingFinish.score,
                                    v3PendingFinish.count,
                                  );
                                }
                              : v3PendingAck === btn.key
                                ? () => {
                                    void acknowledgeV3CareActivityOnce(btn.key);
                                  }
                                : undefined
                          : isTutorialPhase
                            ? isPulsing
                              ? () => {
                                  setTutorialStep(btn.key);
                                  setActiveMinigame(btn.key);
                                }
                              : undefined
                            : btnLockedByGameRules
                              ? undefined
                              : () => handleStartSession(btn.key)
                      }
                      disabled={activityDisabled}
                      aria-disabled={activityDisabled ? true : undefined}
                      title={
                        v3Card
                          ? metelkaBlocksCare
                            ? undefined
                            : activitiesInteractionLocked
                            ? ROOTS_COLLECTION_INCOMPLETE_HINT
                            : v3PendingFinish?.activity === btn.key
                            ? "Повторить отправку результата (finish)"
                            : v3PendingAck === btn.key
                              ? "Повторить acknowledge"
                              : v3CanStart
                                ? "Запуск v3 Care activity"
                                : v3Card.uiState === "completed"
                                  ? "Завершено в текущем v3 Care cycle"
                                  : v3Card.uiState === "session-locked"
                                    ? "Другая v3 активность уже активна"
                                    : `Нужно ≥ ${5} сек. запаса`
                          : !tutorialRequiresThis && v2CareStartBlocked
                            ? `Нужно ≥ ${V2_CARE_MIN_START_SECONDS} сек. энергии`
                            : undefined
                      }
                      aria-label={btn.label}
                      data-v3-activity-card={useV3 ? btn.key : undefined}
                      data-v3-activity-state={v3Card?.uiState}
                      data-v3-activity-locked={
                        v3VisuallyLocked ? "true" : undefined
                      }
                      data-v3-activity-legacy-start={
                        allowLegacyStart ? "true" : "false"
                      }
                      data-v3-activity-can-start={v3CanStart ? "true" : "false"}
                    >
                      {v3Card && !v3ShowFill ? (
                        <V3ActivityReserveFill
                          kind={btn.key}
                          fillPercent={v3ActivityReserveFillPercent(
                            v3Card.reserveSeconds,
                            v3Card.dailyCapSeconds,
                          )}
                          muted={
                            v3Card.uiState === "disabled" ||
                            v3Card.uiState === "session-locked"
                          }
                        />
                      ) : null}
                      {v3ShowFill && (
                        <div
                          className="action-btn-fill"
                          data-care-fill-layer="true"
                          data-v3-activity-fill={btn.key}
                          style={{ height: `${v3DisplayPct}%` }}
                          onTransitionEnd={(e) => {
                            if (e.propertyName !== "height") return;
                            if (v3PendingAck !== btn.key) return;
                            if (btn.key !== lastCompletedActivityRef.current) return;
                            if (
                              !shouldAutoAckV3CareActivity(btn.key, tutorialDone)
                            ) {
                              return;
                            }
                            void acknowledgeV3CareActivityOnce(btn.key);
                          }}
                        />
                      )}
                      <div className="action-btn-content">
                        {v3Card?.uiState === "completed" && !v3Card.sessionActiveHere ? (
                          <CheckCircle2 size={16} strokeWidth={2.25} />
                        ) : (
                          icon
                        )}
                        {/* Seconds only after reserve accrues; 0 с → icon only.
                            Metelka cleaning: Care trio unmounted (Metelka only). */}
                        {v3Card &&
                        !excessCleaning &&
                        v3Card.reserveSeconds > 0 &&
                        !(
                          v3Card.uiState === "completed" &&
                          !v3Card.sessionActiveHere
                        ) ? (
                          <span
                            className="v3-activity-reserve-seconds"
                            data-v3-activity-seconds-label="true"
                            data-v3-activity-seconds={String(v3Card.reserveSeconds)}
                          >
                            {v3Card.reserveSeconds} с
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </CareActionsRow>
            </motion.div>
          </AnimatePresence>
        ) : (
          <>
              {/* Keep muted cubes while showRewards too — never `null` between
                  incomeUiHold end and exitPostCareUi (that gap blinked active). */}
              {(showSpentActivityGhost || showRewards) && !careDiverging ? (
                <div
                  className="session-actions"
                  data-care-phase="rewards-ghost"
                  data-tutorial-activities-exhausted={
                    tutorialActivitiesExhausted ? "true" : undefined
                  }
                >
                  <div className="action-buttons-row activities-disabled">
                    {([
                      { key: "water" as const, icon: <Droplets size={16} strokeWidth={2.25} /> },
                      { key: "sun" as const, icon: <Sun size={16} strokeWidth={2.25} /> },
                      { key: "fertilizer" as const, icon: fertilizerBtnIcon(16) },
                    ]).filter((btn) =>
                      v3VisibleActivityKinds(viewMode, tutorialDone).includes(
                        btn.key,
                      ),
                    ).map((btn) => {
                      const ghostSeconds =
                        useV3 && game.v3Roots
                          ? Math.max(
                              0,
                              Math.floor(
                                Number(game.v3Roots.reserves?.[btn.key]?.seconds) ||
                                  0,
                              ),
                            )
                          : null;
                      return (
                      <div
                        key={btn.key}
                        className={`action-btn-bank${
                          ghostSeconds != null ? " action-btn-bank--v3-reserve" : ""
                        } action-btn-bank--v3-locked`}
                      >
                        <div className="action-btn-content">
                          {btn.icon}
                          {ghostSeconds != null && ghostSeconds > 0 ? (
                            <span
                              className="v3-activity-reserve-seconds"
                              data-v3-activity-seconds-label="true"
                              data-v3-activity-seconds={String(ghostSeconds)}
                            >
                              {ghostSeconds} с
                            </span>
                          ) : null}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div
                  className={`session-actions ${fadeActivities ? "activities-fade" : ""}${
                    showCompletionStage && !merging && !careDiverging && !showCareShovelUi
                      ? " session-actions-ready"
                      : ""
                  }${merging ? " session-actions--converging" : ""}${
                    careDiverging ? " session-actions--diverging" : ""
                  }`}
                  data-care-phase={carePhase}
                  data-care-diverging={careDiverging ? "true" : undefined}
                >
                  {/* Merge: shovel fades in. Diverge: shovel fades out while trio splits. */}
                  {(showCareShovelUi || merging || careDiverging) && (
                    <div
                      className="session-actions-care-shovel-slot"
                      data-care-shovel-slot="true"
                    >
                      <div className="action-buttons-row action-buttons-row--care-shovel">
                        {/* Spacers always on — avoids layout jerk when merge ends. */}
                        <div className="action-btn-bank" style={{ opacity: 0, pointerEvents: "none" }} aria-hidden="true" />
                        <motion.button
                          type="button"
                          className={`care-btn${careClicked ? " care-btn-clicked" : ""}`}
                          data-care-shovel="true"
                          data-care-shovel-converge={merging ? "true" : undefined}
                          data-care-shovel-diverge={careDiverging ? "true" : undefined}
                          initial={careShovelConvergeInitial(merging)}
                          animate={careShovelConvergeAnimate(
                            merging,
                            careDiverging,
                            showCareShovelUi || merging || careDiverging,
                          )}
                          transition={careShovelConvergeTransition(
                            merging,
                            careDiverging,
                          )}
                          disabled={merging || careDiverging || careClicked}
                          onClick={
                            careClicked || merging || careDiverging
                              ? undefined
                              : () => {
                                  pressCareShovelRef.current();
                                }
                          }
                        >
                          {!careClicked ? (
                            <div
                              className="action-btn-fill"
                              style={{
                                height: `${resolveCareShovelFillPercent({
                                  waterPct: waterResultPct,
                                  sunPct: lightResultPct,
                                  fertilizerPct: fertilizerResultPct,
                                  cycleActivities:
                                    game.v3Roots?.careCycle?.activities,
                                  averageSkill:
                                    game.v3Roots?.careCycle?.averageSkill,
                                  combinedFallback: skillScoreRef.current,
                                })}%`,
                              }}
                            />
                          ) : null}
                          <Shovel size={16} strokeWidth={2.25} />
                        </motion.button>
                        <div className="action-btn-bank" style={{ opacity: 0, pointerEvents: "none" }} aria-hidden="true" />
                      </div>
                    </div>
                  )}
                  {/* Trio: merge together, or diverge from «Уход» back to three cubes. */}
                  {(!showCareShovelUi || merging || careDiverging) && (
                    <div
                      className={`action-buttons-row${
                        merging ? " action-buttons-row--converging" : ""
                      }${
                        careDiverging
                          ? " action-buttons-row--diverging activities-disabled"
                          : ""
                      }`}
                      data-care-converge={merging ? "true" : undefined}
                      data-care-diverge={careDiverging ? "true" : undefined}
                    >
                      {([
                        { key: "water" as const, icon: <Droplets size={16} strokeWidth={2.25} />, label: "Вода", color: V3_ACTIVITY_ACCENT_COLORS.water, done: game.water, pct: waterResultPct },
                        { key: "sun" as const, icon: <Sun size={16} strokeWidth={2.25} />, label: "Свет", color: V3_ACTIVITY_ACCENT_COLORS.sun, done: game.sun, pct: lightResultPct },
                        {
                          key: "fertilizer" as const,
                          icon: fertilizerBtnIcon(16),
                          label: v3ActivityButtonLabel("fertilizer", viewMode),
                          color: V3_ACTIVITY_ACCENT_COLORS.fertilizer,
                          done: game.fertilizer,
                          pct: fertilizerResultPct,
                        },
                      ] as const).filter((btn) =>
                        v3VisibleActivityKinds(viewMode, tutorialDone).includes(
                          btn.key,
                        ),
                      ).map((btn, btnIndex) => {
                        const v3Completed =
                          useV3 &&
                          game.v3Roots?.careCycle?.activities?.[btn.key]
                            ?.completed === true;
                        const completedFlag = useV3
                          ? v3Completed || btn.pct != null
                          : ENABLE_ECONOMY_V2_CARE
                            ? !!(v2Care.completed[btn.key] || btn.done)
                            : !!btn.done;
                        const careDone = isCareActivityCubeDone({
                          fillPercent: btn.pct,
                          completedFlag:
                            completedFlag ||
                            (!tutorialDone &&
                              tutorialStep === "complete" &&
                              btn.pct != null),
                        });
                        const fillTarget = btn.pct;
                        const displayPct = displayFillHeights[btn.key];
                        const energyLocked =
                          !useV3 &&
                          !careDone &&
                          (ENABLE_ECONOMY_V2_CARE
                            ? v2Care.allCompleted ||
                              (v2CareActive &&
                                durationFromServerAllocation(v2Care.allocation, btn.key) < 5)
                            : SHOW_ECONOMY_V2_MOCKS && (v2Alloc?.[btn.key] ?? 0) <= 0);
                        // Diverge = already-used cubes (same muted ghost shell), never “fresh” colored.
                        const showFillLayer =
                          !careDiverging && (careDone || fillTarget != null);
                        const convergeAxis = useV3RootsUi ? "x" : "y";
                        const slot = careConvergeSlotForIndex(btnIndex);
                        const divergeReserveSeconds =
                          careDiverging && useV3 && game.v3Roots
                            ? Math.max(
                                0,
                                Math.floor(
                                  Number(
                                    game.v3Roots.reserves?.[btn.key]?.seconds,
                                  ) || 0,
                                ),
                              )
                            : null;
                        return (
                          <motion.button
                            type="button"
                            key={btn.key}
                            className={`action-btn-bank${
                              !careDiverging && careDone ? " action-btn-done" : ""
                            }${
                              !careDiverging && energyLocked
                                ? " action-btn-energy-locked"
                                : ""
                            }${
                              divergeReserveSeconds != null
                                ? " action-btn-bank--v3-reserve action-btn-bank--v3-locked"
                                : ""
                            }`}
                            style={
                              (careDiverging
                                ? { pointerEvents: "none" as const }
                                : {
                                    ...v3ActivityChromeVars(btn.key),
                                    ...(showCompletionStage ||
                                    energyLocked ||
                                    careDone
                                      ? { pointerEvents: "none" as const }
                                      : {}),
                                  }) as React.CSSProperties
                            }
                            initial={
                              careDiverging
                                ? careTrioDivergeInitial(slot, convergeAxis)
                                : false
                            }
                            animate={careTrioConvergeAnimate(
                              merging,
                              slot,
                              convergeAxis,
                            )}
                            transition={
                              careDiverging
                                ? careTrioDivergeTransition()
                                : careTrioConvergeTransition()
                            }
                            onClick={
                              !careDiverging &&
                              !careDone &&
                              !energyLocked &&
                              !useV3
                                ? () => {
                                    if (!ENABLE_ECONOMY_V2_CARE && v2Alloc) {
                                      armSpendForActivity(btn.key, v2Alloc);
                                    }
                                    setActiveMinigame(btn.key);
                                  }
                                : undefined
                            }
                            disabled={
                              careDiverging ||
                              !!careDone ||
                              actionLoading ||
                              energyLocked ||
                              !!pendingActivitySync ||
                              useV3
                            }
                            data-care-activity={btn.key}
                            data-care-done={
                              careDiverging || careDone ? "true" : "false"
                            }
                            data-care-fill-target={
                              !careDiverging && fillTarget != null
                                ? String(fillTarget)
                                : undefined
                            }
                            data-care-fill={String(
                              careDiverging ? 0 : displayPct,
                            )}
                          >
                            {showFillLayer && (
                              <div
                                className="action-btn-fill"
                                data-care-fill-layer="true"
                                data-care-fill-activity={btn.key}
                                style={{ height: `${displayPct}%` }}
                                onTransitionEnd={(e) => {
                                  if (e.propertyName !== "height") return;
                                  if (carePhase !== "activities_completed") return;
                                  if (btn.key !== lastCompletedActivityRef.current) return;
                                  // Last (third) cube fill finished — unlock hold → converge.
                                  markAllResultsPresented();
                                }}
                              />
                            )}
                            {careDiverging ? (
                              <div className="action-btn-content">
                                {btn.icon}
                                {divergeReserveSeconds != null &&
                                divergeReserveSeconds > 0 ? (
                                  <span
                                    className="v3-activity-reserve-seconds"
                                    data-v3-activity-seconds-label="true"
                                    data-v3-activity-seconds={String(
                                      divergeReserveSeconds,
                                    )}
                                  >
                                    {divergeReserveSeconds} с
                                  </span>
                                ) : null}
                              </div>
                            ) : careDone ? (
                              <div className="action-btn-top">
                                <CheckCircle2 size={16} strokeWidth={2.25} />
                              </div>
                            ) : (
                              <div className="action-btn-content">
                                {btn.icon}
                              </div>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
          </>
        )}
        </motion.div>
        </MotionConfig>
        </div>
        </SessionActionsPortal>
        ) : null}

        {/*
          Income +₽ flash is a direct `.game-area` child (not inside the roots
          wipe-layer). Framer clip-path on the wipe box clips overflow and hid
          the tutorial / Care flash left of the chest.
        */}
        <AnimatePresence>
          {showIncomePopup && (
            <motion.div
              key={incomePopupKey}
              className={`field-income-popup field-income-popup--ported${
                incomePopupTone === "stone"
                  ? " field-income-popup--stone"
                  : ""
              }`}
              data-field-income-popup="true"
              data-income-popup-tone={incomePopupTone}
              data-income-popup-ported="true"
              style={
                incomePopupAnchor
                  ? ({
                      ["--income-popup-x" as string]: `${incomePopupAnchor.x}px`,
                      ["--income-popup-y" as string]: `${incomePopupAnchor.y}px`,
                    } as CSSProperties)
                  : undefined
              }
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <motion.span
                className="income-popup-icon"
                initial={{ scale: 0.5, rotate: 15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  duration: 0.28,
                  ease: [0.34, 1.56, 0.64, 1],
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect
                    x="2"
                    y="5"
                    width="16"
                    height="11"
                    rx="2"
                    fill="currentColor"
                    fillOpacity="0.15"
                  />
                  <path d="M2 8h16" />
                  <circle
                    cx="14.5"
                    cy="12"
                    r="1.2"
                    fill="currentColor"
                    stroke="none"
                  />
                </svg>
              </motion.span>
              <span className="income-popup-label">
                +
                {lastIncomeAmount >= 1
                  ? Math.floor(lastIncomeAmount).toLocaleString("ru-RU")
                  : lastIncomeAmount.toLocaleString("ru-RU", {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}{" "}
                ₽
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <IsoGridOverlay />
        <MountainDebugOverlay cameraX={fieldCameraX} cameraY={fieldCameraY} />

      </div>



      {false && showCompletionStage && !showRewards && (
        <button
          className="transition-btn"
          onClick={() => {
            handleGoToRewards();
          }}
        >
          Перейти к начислениям
        </button>
      )}


      {/* Streak widget — first visit today */}
      <AnimatePresence>
        {showStreakWidget && (
          <motion.div
            className="help-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={dismissStreakWidget}
          >
            <motion.div
              className="help-modal streak-widget-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="streak-widget-header">
                <span className="streak-widget-title">Награды посещений</span>
                <button className="help-modal-close" onClick={dismissStreakWidget}>✕</button>
              </div>
              <p className="streak-widget-sub">Заходите каждый день, чтобы получать бонусы</p>

              {(() => {
                // Single SoT with Economy v3: prefer server currentVisitDay, else streak mapping.
                const visitDay =
                  state.game.v3Roots?.currentVisitDay != null &&
                  Number.isFinite(state.game.v3Roots.currentVisitDay)
                    ? Math.max(1, Math.floor(state.game.v3Roots.currentVisitDay))
                    : resolveCurrentVisitDay(state.game.streakDays);
                const { allMaxed, activeIndex } =
                  getVisitRewardCalendarState(visitDay);
                // Visit reward = daily preset bonus (+1…+5 с), not bank game-seconds.
                const days = [1, 2, 3, 4, 5].map((day) => ({
                  label: `День ${day}`,
                  reward: `+${getStreakBonusSeconds(day)} сек`,
                }));
                return (
                  <div className="streak-days-row">
                    {days.map((d, i) => {
                      const done = allMaxed || i < activeIndex;
                      const active = !allMaxed && i === activeIndex;
                      return (
                        <div key={i} className={`streak-day-slot${done ? " streak-day-done" : active ? " streak-day-active" : " streak-day-upcoming"}`}>
                          <div className="streak-day-icon">
                            {done ? "✓" : active ? "⭐" : "🔒"}
                          </div>
                          <div className="streak-day-label">{d.label}</div>
                          <div className="streak-day-reward">{d.reward}</div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              <div className="streak-widget-streak">
                {(() => {
                  const visitDay =
                    state.game.v3Roots?.currentVisitDay != null &&
                    Number.isFinite(state.game.v3Roots.currentVisitDay)
                      ? Math.max(1, Math.floor(state.game.v3Roots.currentVisitDay))
                      : resolveCurrentVisitDay(state.game.streakDays);
                  return `Текущая серия: ${visitDay} ${visitDay === 1 ? "день" : visitDay < 5 ? "дня" : "дней"}`;
                })()}
              </div>
              <button className="streak-widget-btn" onClick={dismissStreakWidget}>
                Забрать
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-screen mini-game modal — outside game-area to avoid clipping */}
      {activeMinigame && (
        <div className="water-game-overlay">
          {!tutorialDone && (
            <div className="tutorial-minigame-banner">
              <span>
                {activeMinigame === "water"
                  ? "Ловите воду!"
                  : activeMinigame === "sun"
                    ? "Ловите солнце!"
                    : "Собирай гранулы в ряд!"}
              </span>
              {activeMinigame === "water" ? (
                <Droplets
                  size={18}
                  strokeWidth={2.25}
                  color={V3_ACTIVITY_ACCENT_COLORS.water}
                />
              ) : activeMinigame === "sun" ? (
                <Sun
                  size={18}
                  strokeWidth={2.25}
                  color={V3_ACTIVITY_ACCENT_COLORS.sun}
                />
              ) : warehouseGears ? (
                <WarehouseGearIcon
                  size={18}
                  color={V3_ACTIVITY_ACCENT_COLORS.fertilizer}
                />
              ) : (
                <FertilizerIcon
                  size={18}
                  filled={false}
                  color={V3_ACTIVITY_ACCENT_COLORS.fertilizer}
                />
              )}
            </div>
          )}
          {activeMinigame === "sun" ? (
            <ClickGameSun
              key={`sun-${useV3 ? `v3-${v3MinigameDurationSec ?? 5}` : !tutorialDone ? "tut" : (v2Alloc?.sun ?? v2Care.allocation.sunSeconds ?? 15)}`}
              onComplete={(score, count) => handleMinigameComplete("sun", score, count)}
              bonusSeconds={
                !tutorialDone || useV3 || ENABLE_ECONOMY_V2_CARE || v3CarePresetSeconds != null
                  ? 0
                  : getStreakBonusSeconds(game.streakDays)
              }
              durationSec={
                useV3
                  ? (v3MinigameDurationSec ?? 5)
                  : !tutorialDone
                    ? TUTORIAL_ACTIVITY_DURATION_SEC
                  : v3CarePresetSeconds != null
                    ? v3CarePresetSeconds
                  : ENABLE_ECONOMY_V2_CARE
                    ? Math.max(
                        5,
                        durationFromServerAllocation(v2Care.allocation, "sun"),
                      )
                    : SHOW_ECONOMY_V2_MOCKS
                      ? Math.max(1, (v2Alloc?.sun ?? 0) || 1)
                      : undefined
              }
            />
          ) : activeMinigame === "fertilizer" ? (
            <FertilizerMatchGame
              key={`fert-${useV3 ? `v3-${v3MinigameDurationSec ?? 5}` : !tutorialDone ? "tut" : (v2Alloc?.fertilizer ?? v2Care.allocation.fertilizerSeconds ?? 15)}`}
              onComplete={(score, count) => handleMinigameComplete("fertilizer", score, count)}
              gears={warehouseGears}
              bonusSeconds={
                !tutorialDone || useV3 || ENABLE_ECONOMY_V2_CARE || v3CarePresetSeconds != null
                  ? 0
                  : getStreakBonusSeconds(game.streakDays)
              }
              durationSec={
                useV3
                  ? (v3MinigameDurationSec ?? 5)
                  : !tutorialDone
                    ? TUTORIAL_ACTIVITY_DURATION_SEC
                  : v3CarePresetSeconds != null
                    ? v3CarePresetSeconds
                  : ENABLE_ECONOMY_V2_CARE
                    ? Math.max(
                        5,
                        durationFromServerAllocation(v2Care.allocation, "fertilizer"),
                      )
                    : SHOW_ECONOMY_V2_MOCKS
                      ? Math.max(1, (v2Alloc?.fertilizer ?? 0) || 1)
                      : undefined
              }
            />
          ) : (
            <FallingGameWater
              key={`water-${useV3 ? `v3-${v3MinigameDurationSec ?? 5}` : !tutorialDone ? "tut" : (v2Alloc?.water ?? v2Care.allocation.waterSeconds ?? 15)}`}
              type={activeMinigame}
              preset={
                useV3
                  ? buildWaterPreset(v3MinigameDurationSec ?? 5)
                  : !tutorialDone
                    ? buildWaterPreset(TUTORIAL_ACTIVITY_DURATION_SEC)
                  : v3CarePresetSeconds != null
                    ? buildWaterPreset(v3CarePresetSeconds)
                  : ENABLE_ECONOMY_V2_CARE
                    ? buildWaterPreset(
                        Math.max(
                          5,
                          durationFromServerAllocation(v2Care.allocation, "water"),
                        ),
                      )
                    : SHOW_ECONOMY_V2_MOCKS
                      ? buildWaterPreset(Math.max(1, (v2Alloc?.water ?? 0) || 1))
                      : resolveWaterPresetV1(getStreakBonusSeconds(game.streakDays))
              }
              onComplete={(score, count) => handleMinigameComplete(activeMinigame, score, count)}
            />
          )}
        </div>
      )}
      <AnimatePresence>
        {showXpHistory && (
          <motion.div
            className="help-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowXpHistory(false)}
          >
            <motion.div
              className="help-modal xp-history-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="help-modal-header">
                <h3 className="help-modal-title">🏆 Рейтинг</h3>
                <button className="help-modal-close" onClick={() => setShowXpHistory(false)}>✕</button>
              </div>

              <div className="xp-modal-tabs">
                {(["days", "xp"] as const).map(tab => (
                  <button
                    key={tab}
                    className={`xp-modal-tab${lbTab === tab ? " xp-modal-tab-active" : ""}`}
                    onClick={() => setLbTab(tab)}
                  >
                    {tab === "days" ? "Дней" : "Опыта"}
                  </button>
                ))}
              </div>

              {leaderboardLoading ? (
                <p className="xp-history-empty">Загрузка...</p>
              ) : leaderboard.length === 0 ? (
                <p className="xp-history-empty">Пока нет игроков</p>
              ) : (() => {
                const sorted = [...leaderboard].sort((a, b) =>
                  lbTab === "days" ? b.loginDays - a.loginDays : b.xp - a.xp
                );
                return (
                  <div className="xp-leaderboard-list">
                    {sorted.map((p, i) => (
                      <div key={p.rank} className={`xp-lb-row${p.isMe ? " xp-lb-row-me" : ""}`}>
                        <span className="xp-lb-rank">
                          #{i + 1}
                        </span>
                        <div className="xp-lb-info">
                          <span className="xp-lb-nick">{p.nickname}{p.isMe ? " (я)" : ""}</span>
                          <span className="xp-lb-meta">Ур.{p.level}</span>
                        </div>
                        <div className="xp-lb-right">
                          {lbTab === "days" ? (
                            <span className="xp-lb-xp">{formatLbLoginDays(p.loginDays)}</span>
                          ) : (
                            <span className="xp-lb-xp">{p.xp} оп.</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLevelModal && (
          <motion.div
            className="help-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              setShowLevelModal(false);
            }}
          >
            <motion.div
              className="help-modal xp-history-modal xp-level-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="xp-history-modal-topbar">
                {editingNick ? (
                  <div className="xp-nick-edit-row">
                    <input
                      className="xp-nick-input"
                      value={nickVal}
                      onChange={e => { setNickVal(e.target.value); setNickErr(""); }}
                      placeholder="Новый ник"
                      maxLength={50}
                      autoFocus
                      onKeyDown={e => { if (e.key === "Enter") saveNick(); if (e.key === "Escape") setEditingNick(false); }}
                    />
                    <button className="xp-nick-confirm" onClick={saveNick} disabled={nickBusy || !nickVal.trim()}>
                      <Check size={13} />
                    </button>
                    <button className="xp-nick-cancel" onClick={() => { setEditingNick(false); setNickErr(""); }}>
                      <X size={13} />
                    </button>
                    {nickErr && <span className="xp-nick-error">{nickErr}</span>}
                  </div>
                ) : (
                  <div className="xp-nick-row">
                    <button className="xp-nick-pencil" onClick={() => { setNickVal(user?.nickname ?? user?.username ?? ""); setEditingNick(true); }} title="Изменить ник">
                      <Pencil size={13} />
                    </button>
                    <span className="xp-history-modal-nick">{user?.nickname ?? user?.username}</span>
                  </div>
                )}
                <button
                  className="help-modal-close"
                  onClick={() => {
                    setShowLevelModal(false);
                  }}
                >
                  ✕
                </button>
              </div>
              {(() => {
                const prog = getLevelProgress(game.playerXP ?? 0);
                const pct = prog.isMax ? 100 : prog.xpNeeded ? Math.min(100, Math.round(prog.xpInLevel / prog.xpNeeded * 100)) : 100;
                return (
                  <div className="xp-level-progress">
                    <div className="xp-level-progress-header">
                      <span className="xp-level-name">{prog.name}</span>
                      <span className="xp-level-num">Уровень {prog.level}</span>
                    </div>
                    <div className="xp-level-bar-track">
                      <div className="xp-level-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="xp-level-points">
                      {prog.isMax
                        ? <span>{prog.xpInLevel} опыт · MAX</span>
                        : <><span>{prog.xpInLevel} / {prog.xpNeeded} опыт</span><span>{pct}%</span></>
                      }
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showAchievements && (
          <AchievementsModal
            warehouseUsed={warehouse.used}
            warehouseCapacity={warehouse.capacity}
            onClose={() => {
              setShowAchievements(false);
              checkPendingAchievements();
            }}
            onClaimed={(result) => {
              const cur = stateRef.current;
              const next = result.warehouse
                ? applyWarehouseToState(cur, result.warehouse)
                : {
                    ...cur,
                    game: { ...cur.game, totalApples: result.totalApples },
                  };
              commitState(next);
              setTotalApples(result.totalApples);
              checkPendingAchievements();
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showTreeInfo && (
          <FarmStagesHelpModal
            treeGrowthMm={game.treeGrowthMM ?? displayGrowthMM}
            warehouseCapacity={warehouse.capacity}
            factoryLifetimeJuice={factory.lifetimeJuice}
            initialTab={farmStagesHelpInitialTab(viewMode)}
            onClose={() => setShowTreeInfo(false)}
          />
        )}

        {showFlaskIncomeHelp && (
          <FlaskIncomeHelpModal
            initialTab={flaskIncomeHelpTab}
            onClose={() => setShowFlaskIncomeHelp(false)}
          />
        )}

        {showVaultCapitalHelp && (
          <VaultCapitalHelpModal
            vaultBalance={vaultBalance}
            treeCapital={Math.max(0, Number(balances.balance) || 0)}
            onClose={() => setShowVaultCapitalHelp(false)}
          />
        )}

        {showDepositInfo && (
          <motion.div
            className="help-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowDepositInfo(false)}
          >
            <motion.div
              className="inc-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="inc-modal-hero">
                <div className="inc-modal-brand">
                  <span className="inc-modal-brand-name">История</span>
                </div>
                <button className="inc-modal-close-btn" onClick={() => setShowDepositInfo(false)}>
                  <X size={14} />
                </button>
                <div className="inc-modal-balance-block">
                  <span className="inc-modal-balance-lbl">Текущий баланс</span>
                  <span className="inc-modal-balance-num">{formatRub(balances.balance)}</span>
                  <div className="inc-modal-earned-chip">
                    <span>Начислено за всё время</span>
                    <span className="inc-modal-earned-val">+{formatRub(balances.earned)}</span>
                  </div>
                </div>
              </div>

              <div className="inc-modal-stats">
                <div className="inc-modal-stat">
                  <span className="inc-modal-stat-val">12%</span>
                  <span className="inc-modal-stat-lbl">Базовая ставка</span>
                </div>
                <div className="inc-modal-stat">
                  <span className="inc-modal-stat-val">{sessionHistory.length}</span>
                  <span className="inc-modal-stat-lbl">Операций</span>
                </div>
                <div className="inc-modal-stat">
                  <span className="inc-modal-stat-val">
                    {sessionHistory.length > 0 ? formatPercent(avgPercent) : "—"}
                  </span>
                  <span className="inc-modal-stat-lbl">Средний %</span>
                </div>
              </div>

              <div className="inc-modal-body">
                {sessionHistory.length === 0 ? (
                  <p className="inc-modal-empty">Начисления появятся после первой сессии</p>
                ) : (
                  <>
                    <div className="inc-modal-section-lbl">Операции</div>
                    <div className="inc-modal-txns">
                      {sessionHistory.map((s, idx) => {
                        const pct = s.base > 0 ? (s.total / s.base) * 12 : 12;
                        const isLast = idx === sessionHistory.length - 1;
                        return (
                          <div key={idx} className="inc-txn">
                            <div className="inc-txn-timeline">
                              <div className="inc-txn-dot" />
                              {!isLast && <div className="inc-txn-line" />}
                            </div>
                            <div className="inc-txn-body">
                              <div className="inc-txn-main-row">
                                <span className="inc-txn-date">{s.date}</span>
                                <span className="inc-txn-amount">+{formatRub(s.total)}</span>
                              </div>
                              <div className="inc-txn-meta">
                                {s.kind === "metelka" && (
                                  <span className="inc-txn-tag inc-txn-tag-bonus">Метелка</span>
                                )}
                                {s.kind === "tutorial" && (
                                  <span className="inc-txn-tag inc-txn-tag-base">
                                    Обучение {formatRub(s.total)}
                                  </span>
                                )}
                                {s.kind === "excess" && s.base <= 0 && s.bonus <= 0 && (
                                  <span className="inc-txn-tag inc-txn-tag-bonus">Избыток</span>
                                )}
                                {s.kind !== "tutorial" && s.base > 0 && (
                                  <span className="inc-txn-tag inc-txn-tag-base">
                                    База {formatRub(s.base)}
                                  </span>
                                )}
                                {s.bonus > 0 && (
                                  <span className="inc-txn-tag inc-txn-tag-bonus">
                                    Бонус +{formatRub(s.bonus)}
                                  </span>
                                )}
                                {(s.kind === "activity" || s.kind === "tutorial") && (
                                  <span className="inc-txn-rate">{formatPercent(pct)} год.</span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
