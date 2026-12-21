import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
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
import FieldBuildStubs from "@/components/FieldBuildStubs";
import FieldBuildProgress from "@/components/FieldBuildProgress";
import FallingGameWater, { GameType } from "@/components/FallingGameWater";
import ClickGameSun from "@/components/ClickGameSun";
import FertilizerMatchGame from "@/components/FertilizerMatchGame";
import FertilizerIcon, { WarehouseGearIcon } from "@/components/FertilizerIcon";
import AchievementsModal, { ACHIEVEMENTS } from "@/components/AchievementsModal";
import { isAchievementClaimable } from "@/lib/achievements";
import { Apple, Droplets, Sun, Play, CheckCircle2, Shovel, X, TreePine, Gift, Clock, Zap, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import LevelWidget from "@/components/LevelWidget";
import LevelUpAnimation from "@/components/LevelUpAnimation";
import { calcLevel, getLevelProgress } from "@/lib/levels";
import GameAreaBg from "@/components/GameAreaBg";
import FieldIsoTileLayer from "@/components/FieldIsoTileLayer";
import FieldPathLayer from "@/components/FieldPathLayer";
import FieldLanterns from "@/components/FieldLanterns";
import FieldGroveTrees from "@/components/FieldGroveTrees";
import FieldLogs from "@/components/FieldLogs";
import FieldStumps from "@/components/FieldStumps";
import FieldGrass from "@/components/FieldGrass";
import FieldRocks from "@/components/FieldRocks";
import FieldFences from "@/components/FieldFences";
import FieldStubLots from "@/components/FieldStubLots";
import IsoGridOverlay from "@/components/IsoGridOverlay";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import AppleBasket from "@/components/AppleBasket";
import FieldGuideModal from "@/components/v2/FieldGuideModal";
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
import HudIconButton from "@/components/HudIconButton";
import EconomyV2MockLayer from "@/components/v2/EconomyV2MockLayer";
import RootEnergyLayer from "@/components/v2/RootEnergyLayer";
import EconomyV3RootSystem, {
  V3_VISUAL_SCALE_SECONDS,
} from "@/components/v2/EconomyV3RootSystem";
import DvorishcheExcessColumn, {
  dvorishcheColumnLiveSeconds,
  dvorishcheColumnRemainingSeconds,
} from "@/components/v2/DvorishcheExcessColumn";
import CapitalChestUnderRoots from "@/components/v2/CapitalChestUnderRoots";
import SkyEconomyCloud from "@/components/v2/SkyEconomyCloud";
import V3RootWaitTimer from "@/components/v2/V3RootWaitTimer";
import { resolveFlaskIncomeHelpTone } from "@/lib/flaskIncomeHelp";
import { computeAverageIncomePercent } from "@/lib/incomeHistoryAvgPercent";
import { formatIncomeHistoryDate } from "@/lib/incomeHistoryDate";
import TreeRewardToken from "@/components/v2/TreeRewardToken";
import factoryJuiceArtUrl from "@/assets/factory-juice-icon.webp";
import tutorialFarmerUrl from "@/assets/tutorial-farmer.webp";
import factoryJuiceCreditArtUrl from "@/assets/factory-juice-collect.webp";
import creditGearArtUrl from "@/assets/activity-reward-gear.webp";
import { recoverProductionProgressFraction } from "@/components/v2/ProductionProgressGain";
import {
  productionFinishFreshness,
  resolveOpenProductionProgress,
} from "@/lib/productionProgressPresentation";
import creditCoinArtUrl from "@/assets/credit-coin-icon.webp";
import capitalTotalBannerUrl from "@/assets/capital-total-banner.webp";
import hudBookArtUrl from "@/assets/hud-book.webp";
import hudTrophyArtUrl from "@/assets/hud-trophy.webp";
import hudScrollArtUrl from "@/assets/hud-scroll.webp";
import hudMedalArtUrl from "@/assets/hud-medal.webp";
import incomeHistoryBagUrl from "@/assets/income-history-bag.webp";
import incomeHistoryScrollUrl from "@/assets/income-history-scroll.webp";
import incomeHistoryTreeUrl from "@/assets/apple-tree-stage1-bare.webp";
import incomeHistoryWarehouseUrl from "@/assets/warehouse-field.webp";
import incomeHistoryFactoryUrl from "@/assets/factory-field.webp";
import incomeHistoryYardUrl from "@/assets/dvorishche-field.webp";
import incomeHistoryBookUrl from "@/assets/field-guide-book.webp";
import ratingTrophyUrl from "@/assets/rating-trophy.webp";
import visitRewardsCalendarUrl from "@/assets/visit-rewards-calendar.webp";
import visitDayCheckUrl from "@/assets/visit-day-check.webp";
import visitDayStarUrl from "@/assets/visit-day-star.webp";
import visitDayLockUrl from "@/assets/visit-day-lock.webp";
import visitClaimHandUrl from "@/assets/visit-claim-hand.webp";
import ratingMedal1Url from "@/assets/rating-medal-1.webp";
import ratingMedal2Url from "@/assets/rating-medal-2.webp";
import ratingMedal3Url from "@/assets/rating-medal-3.webp";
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
import creditAppleArtUrl from "@/assets/credit-apple-icon.webp";
import creditGrowthArtUrl from "@/assets/credit-growth-icon.webp";
import creditXpArtUrl from "@/assets/credit-xp-icon.webp";
import metelkaWebArtUrl from "@/assets/excess-web.webp";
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
  resolveMetelkaPendingAfterSnapshot,
  shouldKeepLateMetelkaFinish,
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
import {
  deriveExcessLiveFields,
  V2_EXCESS_PRESET_MAX,
} from "@/lib/excessEconomyDerive";
import {
  isExcessResultAvailable,
  shouldOpenMetelkaResultOverlay,
} from "@/lib/excessResultUi";
import {
  resolveYardActivitySurface,
  yardResultClearedCount,
  yardResultPanelClick,
} from "@/lib/yardActivityFinish";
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
  applyCycleDurationDeltaCommit,
  applyEconomyV3FromServerGame,
  applyEconomyV3RootsToState,
  economyV3DebugReadout,
  economyV3SnapshotSupersedes,
  economyV3StateRevision,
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
  V3_CARE_PLAYABLE_MIN_SECONDS,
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
  appleFractionalAwardPoints,
  resolveCareAppleSpriteCount,
  sunCareSpriteCount,
  pickV3CareCycleForGrowth,
  resolveV3CareGrowthMmDelta,
  shouldAcknowledgeV3CareCycle,
  careActivityResultHasVisibleReward,
  shouldAutoAckV3CareActivity,
  resolveV3CareWindowActivate,
  careCycleRewardQueueKey,
  resolveCareShovelAutoPressKey,
  shouldEnqueueCareCycleReward,
  isTutorialSettledCareCycle,
  rememberTutorialSettledCareCycle,
  readTutorialSettledCareCycle,
  shouldRenderV3ActivityAsShovel,
  shouldRenderV3SunAsShovel,
  shouldShowV3CareShovel,
  shouldShowV3RewardPreview,
} from "@/lib/v3CareClient";
import {
  describeStoredResourceReward,
  warehouseIsFull,
} from "@/lib/warehouseOverflow";
import {
  canEnterDvorishche,
  canEnterWarehouse,
  canEnterFactory,
  canPressDvorishcheMetelka,
  canTransferDvorishcheExcess,
  v3VisibleActivityKinds,
  v3VisibleRootKinds,
  v3SkyChromeAccent,
  v3ObjectFlaskChrome,
  v3ActivityButtonLabel,
  skyObjectStageLabel,
  farmStagesHelpInitialTab,
  shouldShowWarehousePageFill,
  canEnterVault,
  canExitVault,
  type FieldMode,
} from "@/lib/fieldMode";
import { useFieldCamera } from "@/lib/useFieldCamera";
import {
  fieldIsoCssVars,
  fieldIsoHostAttrs,
} from "@/lib/fieldIsoObjects";
import FarmCapitalBoard from "@/components/v2/FarmCapitalBoard";
import WarehouseBoard from "@/components/v2/WarehouseBoard";
import WarehouseWindow from "@/components/v2/WarehouseWindow";
import AppleTreeWindow from "@/components/v2/AppleTreeWindow";
import FactoryWindow from "@/components/v2/FactoryWindow";
import DvorishcheWindow from "@/components/v2/DvorishcheWindow";
import {
  applyWarehouseToState,
  displayGearProgressPercent,
  formatGearCollectCredit,
  formatPlainCredit,
  REWARD_CREDIT_FLOAT,
  inferWarehouseGearAward,
  parseWarehouseGearAward,
  parseWarehousePublic,
  warehouseCapacityAwarded,
  warehouseRewardTokenOffset,
  WAREHOUSE_REWARD_DROP_S,
  WAREHOUSE_REWARD_DROP_Y,
  WAREHOUSE_CAPACITY_GAIN_MS,
  WAREHOUSE_GEAR_GAIN_MS,
} from "@/lib/warehouse";
import {
  completeRewardCreditPlayback,
  INITIAL_REWARD_CREDIT,
  startRewardCreditPlayback,
  stopRewardCreditPlayback,
  type RewardCreditKind,
} from "@/lib/rewardCreditPlayback";
import { FACTORY_CHARGE_REVEAL_MS } from "@/lib/factoryChargeReveal";
import {
  applyFactoryToState,
  canFillFactory,
  displayJuiceProgressPercent,
  factoryCoveredSeconds,
  formatFactoryCharge,
  V3_FACTORY_T_MIN,
  formatFactoryError,
  parseFactoryPublic,
} from "@/lib/juiceProduction";
import FieldObjectCapital from "@/components/v2/FieldObjectCapital";
import FieldObjectEnergyCloudLayer from "@/components/FieldObjectEnergyCloudLayer";
import {
  dvorishcheEnergyCloudParts,
  objectEnergyCloudFillRatio,
  objectEnergyStockSeconds,
  resolveObjectEnergyFillMaxSeconds,
  resolveObjectEnergyOutline,
  resolveYardEnergyOutline,
} from "@/lib/objectEnergyCloud";
import {
  incomeHistorySourceFromRow,
  mergeIncomeHistorySources,
  type IncomeHistorySource,
} from "@/lib/incomeHistorySource";
import {
  applyObjectIncomeToFarmCapital,
  applyVaultIncomeToFarmCapital,
  farmCapitalForFieldMode,
  farmCapitalFromBalances,
  formatFarmCapitalAmount,
  farmActivityIncomeObjectForFieldMode,
  farmCapitalSnapshotKey,
} from "@/lib/farmCapital";
import {
  clampDvorishcheMetelkaReserve,
  clearDvorishcheYardUi,
  loadDvorishcheYardUi,
  loadTutorialYardCellSeconds,
  loadTutorialYardRewardClaimed,
  markTutorialYardRewardClaimed,
  persistDvorishcheYardUi,
  saveTutorialYardCellSeconds,
} from "@/lib/dvorishcheYardUi";
import { persistSkyHudClosed } from "@/lib/skyHudClosed";
import {
  closeDebugPanel,
  debugOpenBlockedReason,
  registerDebugPanelPrepare,
  type DebugPanelDecision,
} from "@/lib/debugPanelChrome";
import {
  collectedFieldAppleIndices,
  fieldRewardSessionKey,
  fieldRewardTokenStillDue,
  loadFieldRewardCollected,
  rememberFieldRewardToken,
  saveFieldRewardCollected,
} from "@/lib/fieldRewardTokens";
import { pulseMetelkaReceive } from "@/lib/v3TransferFlight";
import {
  acceptDebugExcessCellSeconds,
  splitDebugCellCollect,
  yardCellSeconds,
} from "@/lib/debugExcessCellStage";
import {
  shouldFreezeV3FlaskClock,
  V3_ROOT_WAIT_HANDOFF_PROTECT_MS,
} from "@/lib/v3RootWaitTimer";
import { clearV3RootWaitClocks } from "@/lib/v3RootWaitTimerClockStorage";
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
import type {
  EconomyV2ExcessState,
  EconomyV3CareActivityResult,
  EconomyV3RootKind,
} from "@/lib/api";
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
  resolveV3CareMinigameDurationSec,
  areAllV3CareActivitiesCompleted,
  getV3CareActivitiesCompleted,
  isV3TutorialActivitiesInteractionLocked,
  mergeTutorialRootsPreserveFill,
  clearV3CareUiAfterTutorial,
  shouldClearStaleV3CareUiAfterTutorial,
  tutorialLevelHudVisible,
  tutorialStepAfterWelcome,
  tutorialRecommendedV3Activity,
  v3TutorialOverlayConfig,
  V3_TUTORIAL_APPLE_TREE,
  V3_TUTORIAL_DVORISHCHE,
  V3_TUTORIAL_FACTORY,
  V3_TUTORIAL_FARM_COMPLETE_INDEX,
  V3_TUTORIAL_FARMER_SPEECH,
  V3_TUTORIAL_GEAR_BRIEF_INDEX,
  V3_TUTORIAL_GEAR_REWARD_INDEX,
  V3_TUTORIAL_ROCKET_SPEECH_INDEX,
  V3_TUTORIAL_VAULT_REDISTRIBUTE,
  V3_TUTORIAL_WAREHOUSE_TOUR,
  V3_TUTORIAL_YARD_ACTION_INDEX,
  V3_WAREHOUSE_TOUR_BEATS,
  type TutorialStep,
} from "@/lib/tutorialFlow";
import { resolveTutorialHighlights } from "@/lib/tutorialHighlight";
import { tutorialNextLotBlocked } from "@/lib/tutorialBuildLot";
import {
  tutorialAutoMove,
  tutorialBackAllowed,
  tutorialForwardLocked,
  tutorialManualForward,
  tutorialSnapshotAfter,
  tutorialSpeechNumber,
  tutorialVaultCloseHoldsSpeech,
  tutorialActionReady,
  tutorialJuiceYardGate,
  type TutorialNavSnapshot,
} from "@/lib/tutorialSpeechNav";
import {
  TUTORIAL_BUILD_FILL_MS,
  TUTORIAL_BUILD_REVEAL_MS,
  tutorialBuildHostStyle,
  tutorialBuildRevealStyle,
  type TutorialBuildObjectId,
} from "@/lib/tutorialBuildProgress";
import {
  markTutorialWarehouseBuilt,
  markTutorialWarehouseCapital,
  resetTutorialWarehouseClock,
  resumeTutorialWarehouseClock,
  tutorialWarehouseRocketSpent,
} from "@/lib/tutorialWarehouseClock";
import {
  markTutorialTreeBuilt,
  markTutorialTreeCapital,
  resetTutorialTreeClock,
  unfreezeTutorialTreeClock,
} from "@/lib/tutorialTreeClock";
import {
  markTutorialFactoryBuilt,
  markTutorialFactoryCapital,
  resetTutorialFactoryClock,
} from "@/lib/tutorialFactoryClock";
import {
  clearTutorialPlace,
  loadTutorialPlace,
  saveTutorialPlace,
} from "@/lib/tutorialPlace";
import { prepareTutorialResume } from "@/lib/tutorialResume";
import {
  TUTORIAL_CARD_ANIMATE,
  TUTORIAL_FAREWELL_MS,
  TUTORIAL_CARD_EXIT,
  TUTORIAL_CARD_INITIAL,
  TUTORIAL_CARD_TRANSITION,
  TUTORIAL_OVERLAY_ANIMATE,
  TUTORIAL_OVERLAY_EXIT,
  TUTORIAL_OVERLAY_INITIAL,
  TUTORIAL_OVERLAY_TRANSITION,
} from "@/lib/tutorialOverlayMotion";
import VaultWidget from "@/components/VaultWidget";
import { clearTutorialWaitClock } from "@/lib/tutorialWaitClock";
import { reconcileMoneyAgainstTutorialRubleFloor } from "@/lib/tutorialCompensation";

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

function levelIslandArtUrl(level: number): string | null {
  return LEVEL_ISLAND_ART[level] ?? null;
}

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
  children,
}: {
  target: HTMLElement | null;
  children: ReactNode;
}) {
  if (!target) return null;
  return createPortal(children, target);
}

export default function GamePage({ state, onStateChange, notif, onClearNotif, onResetAccount }: Props) {
  const { user, logout } = useAuth();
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
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [accountReset, setAccountReset] = useState(0);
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
  const metelkaClaimBusyRef = useRef(false);
  const metelkaClaimedTokenRef = useRef<string | null>(null);
  const [metelkaClaimError, setMetelkaClaimError] = useState<string | null>(null);
  const metelkaXpAnimTokenRef = useRef<string | null>(null);
  const [careClicked, setCareClicked] = useState(false);
  const [showActivityGhost, setShowActivityGhost] = useState(false);
  /** Compact error / status for v3 Care activity lifecycle (preview). */
  const [v3CareBusy, setV3CareBusy] = useState(false);
  const [factoryFillBusy, setFactoryFillBusy] = useState(false);
  const [factoryChargeAnimating, setFactoryChargeAnimating] = useState(false);
  const [factoryChargeReveal, setFactoryChargeReveal] = useState(0);
  const factoryFillLockRef = useRef(false);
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
  /** Cycle ids whose fresh claim already entered the reward queue. */
  const presentedCareCycleRewardKeysRef = useRef(new Set<string>());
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
    juiceAward: number;
  } | null>(null);
  const tutorialWarehouseRewardRef = useRef(false);
  const tutorialFactoryRewardRef = useRef(false);
  const tutorialFactoryJuiceShownRef = useRef(false);
  /** Server snapshot of the activity reward. Kept until acknowledge succeeds. */
  const careResultRef = useRef<EconomyV3CareActivityResult | null>(null);
  /** Reward window was opened from the snapshot, so acknowledge must not open it again. */
  const careRewardPresentedRef = useRef(false);
  /** Activity whose reward window should acknowledge when it closes. */
  const careRewardAckRef = useRef<EconomyV3RootKind | null>(null);
  const careRewardSawUiRef = useRef(false);
  /** Sun finish already wrote XP, apples, and mm. The window plays the snapshot. */
  const sunPayoutRef = useRef<{
    xp: number;
    base: number;
    bonus: number;
    playerXp: number;
    playerLevel: number;
    sprites: number;
    storedApples: number;
    discardedApples: number;
    mm: number;
    remainder: number;
    /** Progress points of a leftover-only sun claim. 0 when a whole apple was stored. */
    progressAwardPercent: number;
    /** Awarded share of one apple, including a completed cycle. */
    progressGainFraction: number;
  } | null>(null);
  const appleFractionalAwardPercentRef = useRef(0);
  const appleProgressGainFractionRef = useRef(0);
  const appleProgressGainTokenRef = useRef(0);
  /** One finish shows the progress label once. Acknowledge must not replay it. */
  const appleProgressGainShownRef = useRef(false);
  const gearProgressGainShownRef = useRef(false);
  const juiceProgressGainShownRef = useRef(false);
  const juiceProgressGainTokenRef = useRef(0);
  const juiceProgressAwardRef = useRef(0);
  const appleStoreLinesRef = useRef<string[]>([]);
  const juiceStoreLinesRef = useRef<string[]>([]);
  const [appleRewardLines, setAppleRewardLines] = useState<string[]>([]);
  const [juiceRewardLines, setJuiceRewardLines] = useState<string[]>([]);
  const [showGrowthAnim, setShowGrowthAnim] = useState(false);
  /** True during +мм beat — defers stage graphic swap. */
  const showGrowthAnimRef = useRef(false);
  showGrowthAnimRef.current = showGrowthAnim;
  const [showApples, setShowApples] = useState(false);
  /** Fertilizer income sits on the warehouse; water on the factory; Care on the tree. */
  const [rewardCoinHost, setRewardCoinHost] = useState<
    "tree" | "warehouse" | "factory"
  >("tree",
  );
  const [appleCount, setAppleCount] = useState(1);
  const [collectedAppleIndices, setCollectedAppleIndices] = useState<number[]>([]);
  const [, setFlyingAppleIndices] = useState<number[]>([]);
  /** Care / Metelka reward click: pulse basket / chest lock while the credit plays. */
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
  /** Which accrual float is allowed on screen. Latest start wins. */
  const [rewardCreditKind, setRewardCreditKind] = useState<RewardCreditKind | null>(
    null,
  );
  const [rewardCreditEpoch, setRewardCreditEpoch] = useState(0);
  const rewardCreditPlaybackRef = useRef(INITIAL_REWARD_CREDIT);
  /** Remount key so +₽ flash always replays. */
  const [incomePopupKey, setIncomePopupKey] = useState(0);
  /** Anchor inside `.game-area` (wipe-layer clip must not hide the flash). */
  const [incomePopupAnchor, setIncomePopupAnchor] = useState<{
    x: number;
    y: number;
    /** Closed sky: pin +₽ to the right of the field building, not the hidden chest. */
    beside?: boolean;
    /** Closed sky, warehouse: pin the credit above the roof. */
    above?: boolean;
  } | null>(null);
  /** Apple-tree ₽ flash is pinned above the canopy; other credits keep their hosts. */
  const incomePopupPlaceRef = useRef<"tree" | "dvorishche" | null>(null);
  const [applePopupAnchor, setApplePopupAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  /** Care = gold; Metelka / excess claim = stone grey. */
  const [incomePopupTone, setIncomePopupTone] = useState<"gold" | "stone">(
    "gold",
  );
  const [fieldMode, setFieldMode] = useState<FieldMode>(() => {
    // A reload must open the farm, not a leftover vault or warehouse window.
    if (!(state.game.tutorialDone ?? true)) return "care";
    return loadDvorishcheYardUi().fieldMode;
  });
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
  /** Debug seconds waiting in the yard cells. The bar does not include them. */
  const [debugStagedCellSeconds, setDebugStagedCellSeconds] = useState(0);
  const debugStagedCellSecondsRef = useRef(0);
  debugStagedCellSecondsRef.current = debugStagedCellSeconds;
  const [tutorialYardCellSeconds, setTutorialYardCellSeconds] = useState<
    number | null
  >(() => loadTutorialYardCellSeconds());
  const tutorialYardCellSecondsRef = useRef(tutorialYardCellSeconds);
  tutorialYardCellSecondsRef.current = tutorialYardCellSeconds;
  const metelkaDisplaySecondsRef = useRef(0);
  metelkaDisplaySecondsRef.current = metelkaDisplaySeconds;
  const excessSessionActiveRef = useRef(false);
  /** Tutorial close: ignore a late web-clear that would reopen the attempt. */
  const excessCancelHoldRef = useRef(false);
  /** Production close: finish now, and keep finishing if the request fails. */
  const metelkaPlayerCloseRef = useRef(false);
  const metelkaCloseLockRef = useRef(false);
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
  /** Keeps Max and the last line mounted while they fade out. */
  const [tutorialLeave, setTutorialLeave] = useState(false);
  const tutorialFinishInFlightRef = useRef(false);
  const [tutorialStep] = useState<TutorialStep>(
    (state.game.tutorialDone ?? true) ? null : tutorialStepAfterWelcome(true)
  );
  /** Max's lines on the plant step. The arrow advances this. */
  prepareTutorialResume();
  const [farmerSpeechIndex, setFarmerSpeechIndex] = useState(
    () =>
      (state.game.tutorialDone ?? true)
        ? 0
        : loadTutorialPlace().farmerSpeechIndex,
  );
  /** Second speech: the player has tapped the vault lot, so the safe replaces the stub. */
  const [vaultPlaced, setVaultPlaced] = useState(
    () =>
      (state.game.tutorialDone ?? true)
        ? false
        : loadTutorialPlace().vaultPlaced,
  );
  const vaultBuiltOnLoadRef = useRef(vaultPlaced);
  const [tutorialBuild, setTutorialBuild] = useState<{
    id: TutorialBuildObjectId;
    phase: "constructing" | "revealing";
  } | null>(null);
  const tutorialBuildRef = useRef<TutorialBuildObjectId | null>(null);
  const tutorialBuildStateRef = useRef(tutorialBuild);
  tutorialBuildStateRef.current = tutorialBuild;
  const tutorialBuildClockRef = useRef(0);
  function startTutorialBuild(id: TutorialBuildObjectId) {
    if (tutorialBuildRef.current) return;
    tutorialBuildRef.current = id;
    tutorialBuildClockRef.current = performance.now();
    const next = { id, phase: "constructing" as const };
    tutorialBuildStateRef.current = next;
    setTutorialBuild(next);
  }
  function completeTutorialConstructing() {
    const current = tutorialBuildStateRef.current;
    if (!current || current.phase !== "constructing") return;
    tutorialBuildClockRef.current = performance.now();
    const next = { id: current.id, phase: "revealing" as const };
    tutorialBuildStateRef.current = next;
    setTutorialBuild(next);
  }
  function completeTutorialReveal() {
    const current = tutorialBuildStateRef.current;
    if (!current || current.phase !== "revealing") return;
    tutorialBuildStateRef.current = null;
    tutorialBuildRef.current = null;
    setTutorialBuild(null);
  }
  useEffect(() => {
    if (!tutorialBuild) return;
    const duration =
      tutorialBuild.phase === "constructing"
        ? TUTORIAL_BUILD_FILL_MS
        : TUTORIAL_BUILD_REVEAL_MS;
    const elapsed = performance.now() - tutorialBuildClockRef.current;
    const timer = window.setTimeout(() => {
      if (tutorialBuild.phase === "constructing") completeTutorialConstructing();
      else completeTutorialReveal();
    }, Math.max(0, duration - elapsed));
    const revealHost: Record<TutorialBuildObjectId, string> = {
      vault: "[data-vault-field-host]",
      warehouse: "[data-apple-basket-host]",
      tree: ".game-tree-wrap",
      factory: "[data-factory-host]",
      dvorishche: "[data-dvorishche-host]",
    };
    const onVisualEnd = (event: AnimationEvent | TransitionEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (tutorialBuild.phase === "constructing") {
        if (event.type !== "animationend") return;
        if (!("animationName" in event) || event.animationName !== "field-build-progress-fill") {
          return;
        }
        if (!target.closest("[data-field-build-progress]")) return;
        completeTutorialConstructing();
        return;
      }
      if (
        event.type === "transitionend" &&
        "propertyName" in event &&
        event.propertyName !== "opacity"
      ) {
        return;
      }
      if (
        event.type === "animationend" &&
        "animationName" in event &&
        event.animationName !== "field-object-appear"
      ) {
        return;
      }
      if (!target.matches(revealHost[tutorialBuild.id])) return;
      completeTutorialReveal();
    };
    window.addEventListener("animationend", onVisualEnd);
    window.addEventListener("transitionend", onVisualEnd);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("animationend", onVisualEnd);
      window.removeEventListener("transitionend", onVisualEnd);
    };
  }, [tutorialBuild]);
  function buildPhase(
    id: TutorialBuildObjectId,
    placed: boolean,
    placedOnLoad: boolean,
  ): "locked" | "constructing" | "revealing" | "built" {
    if (!placed) return "locked";
    if (placedOnLoad || tutorialBuild?.id !== id) return "built";
    return tutorialBuild.phase;
  }
  /** Stage 4: forward stays locked until the safe window has been closed. */
  const [stage4VaultClosed, setStage4VaultClosed] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage4VaultClosed,
  );
  const stage4VaultOpenedRef = useRef(false);
  /** Fade only after the hammer bar. A refresh already has the safe. */
  const vaultPhase = buildPhase("vault", vaultPlaced, vaultBuiltOnLoadRef.current);
  const vaultAppear = vaultPhase === "revealing";
  const vaultAppearStyle = tutorialBuildHostStyle(
    vaultPhase,
    vaultAppear ? tutorialBuildRevealStyle() : undefined,
  );
  /** Fifth speech: the player has tapped the warehouse lot. */
  const [warehousePlaced, setWarehousePlaced] = useState(
    () =>
      (state.game.tutorialDone ?? true)
        ? false
        : loadTutorialPlace().warehousePlaced,
  );
  /**
   * Stage 6: idle until the stage-5 arrow, ready while the tour is open.
   * redistribute is stage 7 on the farm. done hides Max after the tour ends.
   */
  const [warehouseTourPhase, setWarehouseTourPhase] = useState<
    "idle" | "ready" | "redistribute" | "done"
  >(() =>
    (state.game.tutorialDone ?? true)
      ? "idle"
      : loadTutorialPlace().warehouseTourPhase,
  );
  const [warehouseTourIndex, setWarehouseTourIndex] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? 0
      : loadTutorialPlace().warehouseTourIndex,
  );
  const [redistributeSpeechIndex, setRedistributeSpeechIndex] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? 0
      : loadTutorialPlace().redistributeSpeechIndex,
  );
  /** Stage 7: the player has opened the warehouse at least once. */
  const [stage7WarehouseOpened, setStage7WarehouseOpened] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage7WarehouseOpened,
  );
  /** Stage 8: apple-tree lot pulses after the gear-reward speech. */
  const [appleTreeStep, setAppleTreeStep] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().appleTreeStep,
  );
  /** Standing lock-stubs are already on the field. The fade is only for a lot that was not there. */
  const [buildLotArrived, setBuildLotArrived] = useState({
    tree: true,
    factory: true,
    dvorishche: true,
  });
  const [appleSpeechIndex, setAppleSpeechIndex] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? 0
      : loadTutorialPlace().appleSpeechIndex,
  );
  const [stage8TransferArmed, setStage8TransferArmed] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage8TransferArmed,
  );
  const [stage8CapitalMoved, setStage8CapitalMoved] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage8CapitalMoved,
  );
  const [stage8TreeOpened, setStage8TreeOpened] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage8TreeOpened,
  );
  const [warehouseRocketUsed, setWarehouseRocketUsed] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().warehouseRocketUsed ||
        tutorialWarehouseRocketSpent(),
  );
  /** Max leaves as soon as the gear explanation's arrow starts the game. */
  const [tutorialGearLaunching, setTutorialGearLaunching] = useState(false);
  /** Tile outline stays until the warehouse boost response lands. */
  const [warehouseBoostLanded, setWarehouseBoostLanded] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().warehouseRocketUsed ||
        tutorialWarehouseRocketSpent(),
  );
  const [appleBoostLanded, setAppleBoostLanded] = useState(false);
  /** Stage 9: -1 until the apple reward, then the factory speech. */
  const [factorySpeechIndex, setFactorySpeechIndex] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? -1
      : loadTutorialPlace().factorySpeechIndex,
  );
  /** Stage 9: the factory lot has been built. Forward stays locked until then. */
  const [factoryBuildStep, setFactoryBuildStep] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().factoryBuildStep,
  );
  /** Stage 9 replica 2: the factory is not left at 0. Any amount is enough. */
  const [stage9FactoryFunded, setStage9FactoryFunded] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage9FactoryFunded,
  );
  /** Replica 2 can be closed before the transfer. The step itself stays open. */
  const [stage9SpeechClosed, setStage9SpeechClosed] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().stage9SpeechClosed,
  );
  const [factoryRocketUsed, setFactoryRocketUsed] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().factoryRocketUsed,
  );
  /** Tile outline stays until the factory boost response lands. */
  const [factoryBoostLanded, setFactoryBoostLanded] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().factoryRocketUsed,
  );
  /** Stage 10 speech. -1 until the factory juice reward starts. */
  const [dvorishcheSpeechIndex, setDvorishcheSpeechIndex] = useState(() => {
    if (state.game.tutorialDone ?? true) return -1;
    const saved = loadTutorialPlace().dvorishcheSpeechIndex;
    if (
      saved >= V3_TUTORIAL_YARD_ACTION_INDEX &&
      saved < V3_TUTORIAL_FARM_COMPLETE_INDEX &&
      loadTutorialYardRewardClaimed()
    ) {
      return V3_TUTORIAL_FARM_COMPLETE_INDEX;
    }
    return saved;
  });
  /** Stage 10: the yard lot has been built. Forward stays locked until then. */
  const [dvorishcheBuildStep, setDvorishcheBuildStep] = useState(() =>
    (state.game.tutorialDone ?? true)
      ? false
      : loadTutorialPlace().dvorishcheBuildStep,
  );
  const [navHoldSpeech, setNavHoldSpeech] = useState<number | null>(() =>
    (state.game.tutorialDone ?? true)
      ? null
      : loadTutorialPlace().navHoldSpeech ?? null,
  );
  const autoSkipSpeechRef = useRef<number | null>(null);
  useEffect(() => {
    if (tutorialDone) {
      clearTutorialPlace();
      return;
    }
    saveTutorialPlace({
      farmerSpeechIndex,
      vaultPlaced,
      stage4VaultClosed,
      warehousePlaced,
      warehouseTourPhase,
      warehouseTourIndex,
      redistributeSpeechIndex,
      stage7WarehouseOpened,
      appleTreeStep,
      appleSpeechIndex,
      stage8TransferArmed,
      stage8CapitalMoved,
      stage8TreeOpened,
      warehouseRocketUsed,
      factorySpeechIndex,
      factoryBuildStep,
      stage9FactoryFunded,
      stage9SpeechClosed,
      factoryRocketUsed,
      dvorishcheSpeechIndex,
      dvorishcheBuildStep,
      navHoldSpeech,
    });
  }, [
    tutorialDone,
    farmerSpeechIndex,
    vaultPlaced,
    stage4VaultClosed,
    warehousePlaced,
    warehouseTourPhase,
    warehouseTourIndex,
    redistributeSpeechIndex,
    stage7WarehouseOpened,
    appleTreeStep,
    appleSpeechIndex,
    stage8TransferArmed,
    stage8CapitalMoved,
    stage8TreeOpened,
    warehouseRocketUsed,
    factorySpeechIndex,
    factoryBuildStep,
    stage9FactoryFunded,
    stage9SpeechClosed,
    factoryRocketUsed,
    dvorishcheSpeechIndex,
    dvorishcheBuildStep,
    navHoldSpeech,
  ]);
  const warehouseBuiltOnLoadRef = useRef(warehousePlaced);
  /** Fade only after the hammer bar. A refresh already has the warehouse. */
  const warehousePhase = buildPhase(
    "warehouse",
    warehousePlaced,
    warehouseBuiltOnLoadRef.current,
  );
  const warehouseAppear = warehousePhase === "revealing";
  const warehouseAppearStyle = tutorialBuildHostStyle(
    warehousePhase,
    warehouseAppear ? tutorialBuildRevealStyle() : undefined,
  );
  const factoryBuiltOnLoadRef = useRef(factoryBuildStep);
  /** Fade only after the hammer bar. A refresh already has the factory. */
  const factoryPhase = buildPhase(
    "factory",
    factoryBuildStep,
    factoryBuiltOnLoadRef.current,
  );
  const factoryAppear = factoryPhase === "revealing";
  const factoryAppearStyle = tutorialBuildHostStyle(
    factoryPhase,
    factoryAppear ? tutorialBuildRevealStyle() : undefined,
  );
  const dvorishcheBuiltOnLoadRef = useRef(dvorishcheBuildStep);
  /** Fade only after the hammer bar. A refresh already has the yard. */
  const dvorishchePhase = buildPhase(
    "dvorishche",
    dvorishcheBuildStep,
    dvorishcheBuiltOnLoadRef.current,
  );
  const dvorishcheAppear = dvorishchePhase === "revealing";
  const dvorishcheAppearStyle = tutorialBuildHostStyle(
    dvorishchePhase,
    dvorishcheAppear ? tutorialBuildRevealStyle() : undefined,
  );
  const [activeAnim, setActiveAnim] = useState<GameType | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showFieldGuide, setShowFieldGuide] = useState(false);
  /** Tutorial plant wipe: mask underground HUD (clip wipe bottom → top). */
  const [undergroundRootsMasked, setUndergroundRootsMasked] = useState(false);
  /** Object cloud stays shut on entry. Open only by clicking a field object. */
  const [skyHudClosed, setSkyHudClosed] = useState(true);
  /** Debug handoff hides the cloud on the same paint as the wrench, without the fade. */
  const [skyHiddenInstant, setSkyHiddenInstant] = useState(false);
  /** Drops settings, help, and the other sheets before their exit animation. */
  const [debugCut, setDebugCut] = useState(false);
  const prepareDebugOpenRef = useRef<() => DebugPanelDecision>(() => ({ ok: true }));
  useEffect(() => {
    registerDebugPanelPrepare(() => prepareDebugOpenRef.current());
    return () => registerDebugPanelPrepare(null);
  }, []);
  useEffect(() => {
    if (!debugCut) return;
    setDebugCut(false);
  }, [debugCut]);
  /** Vault close must not mount the apple cloud while the sky panel shuts. */
  const [suppressCareSky, setSuppressCareSky] = useState(false);
  /** Warehouse: second cloud (stock) stays hidden until the left arrow. */
  const [warehouseStockOpen, setWarehouseStockOpen] = useState(false);
  const [warehouseCapacityGain, setWarehouseCapacityGain] = useState(0);
  const [showWarehouseGearToken, setShowWarehouseGearToken] = useState(false);
  const [showFactoryJuiceToken, setShowFactoryJuiceToken] = useState(false);
  const showWarehouseGearTokenRef = useRef(false);
  const showApplesRef = useRef(false);
  const showFactoryJuiceTokenRef = useRef(false);
  showWarehouseGearTokenRef.current = showWarehouseGearToken;
  showApplesRef.current = showApples;
  showFactoryJuiceTokenRef.current = showFactoryJuiceToken;
  /** Keep roof left/right offsets after the other token is collected. */
  const [warehouseGearAward, setWarehouseGearAward] = useState(0);
  const [appleProgressGain, setAppleProgressGain] = useState(0);
  const [gearProgressGain, setGearProgressGain] = useState(0);
  const [juiceProgressGain, setJuiceProgressGain] = useState(0);
  const warehouseGearCollectedRef = useRef(false);
  const factoryJuiceCollectedRef = useRef(true);
  const factoryJuiceAwardRef = useRef(0);
  const warehouseCellCollectRef = useRef(false);
  const tutorialWarehouseBoostRef = useRef(false);
  const tutorialAppleBoostRef = useRef(false);
  const tutorialFactoryBoostRef = useRef(false);
  const appleCellCollectRef = useRef(false);
  const factoryCellCollectRef = useRef(false);
  const warehouseGearAwardRef = useRef(0);
  /** Whole gears stored by the finish that produced the roof token. */
  const warehouseGearStoredRef = useRef(0);
  const warehouseGearGainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const appleCreditTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const juiceCreditTimerRef = useRef<number | null>(null);
  const clearRewardCreditTimersRef = useRef<() => void>(() => {});
  const skyWasClosedRef = useRef(true);
  const warehouseCapacityGainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  useEffect(() => {
    persistSkyHudClosed(skyHudClosed);
  }, [skyHudClosed]);
  useEffect(() => {
    const wasClosed = skyWasClosedRef.current;
    skyWasClosedRef.current = skyHudClosed;
    if (!wasClosed && skyHudClosed) stopRewardCredits();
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
  function revealSkyHud() {
    closeDebugPanel();
    setSkyHiddenInstant(false);
    setSkyHudClosed(false);
  }
  function enterFieldMode(mode: FieldMode) {
    closeDebugPanel();
    stopRewardCredits();
    closeInterfaceWindows();
    setSuppressCareSky(false);
    revealSkyHud();
    setWarehouseStockOpen(false);
    clearWarehouseCapacityGain();
    setFieldMode(mode);
  }
  const [showDepositInfo, setShowDepositInfo] = useState(false);
  const [showXpHistory, setShowXpHistory] = useState(false);
  /** Apple badge stays hidden until a reward beat reveals it. */
  const [tutorialShowAppleBadge, setTutorialShowAppleBadge] = useState(false);
  /** Level badge during tutorial Care rewards (XP flash → growth → apples). */
  const [tutorialShowLevelBadge, setTutorialShowLevelBadge] = useState(false);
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
  const visitRewardNotice =
    localStorage.getItem("streak_widget_date") !== localCalendarDateISO();
  useEffect(() => {
    if (!showXpHistory) return;
    setLeaderboardLoading(true);
    api.getLeaderboard()
      .then(r => setLeaderboard(r.players))
      .catch(() => {})
      .finally(() => setLeaderboardLoading(false));
  }, [showXpHistory]);

  useEffect(() => {
    if (!accountFormOpen) return;
    function handleClick(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setAccountReset((n) => n + 1);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [accountFormOpen]);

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
  /**
   * Sun cycle the lesson already paid. Live auto-press and the leftover
   * shovel effect must not claim it again. Survives F5 in this browser.
   */
  const [tutorialSettledCycleStartedAt, setTutorialSettledCycleStartedAt] =
    useState<string | null>(() => readTutorialSettledCareCycle());
  const tutorialSettledCycleRef = useRef(tutorialSettledCycleStartedAt);
  tutorialSettledCycleRef.current = tutorialSettledCycleStartedAt;
  const pressCareShovelRef = useRef<() => void>(() => {});
  /** Re-render after Metelka «Уход» so XP / coin can appear. */
  const [, setMetelkaShovelNonce] = useState(0);
  const [metelkaCoinFlight, setMetelkaCoinFlight] = useState<{
    x: number;
    y: number;
  } | null>(null);
  /** Auto-claim Metelka coin after METELKA_COIN_AUTO_CLAIM_MS if untouched. */
  const metelkaCoinAutoClaimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const claimMetelkaCoinRef = useRef<() => void>(() => {});
  const collectedAppleIndicesRef = useRef<number[]>([]);
  const appleCountRef = useRef(1);
  /** Whole apples this wave. One icon still pays the full amount. */
  const careAppleAwardRef = useRef(0);
  /** One tree token for leftover apple progress. Click does not credit a whole apple. */
  const applePresentationOnlyRef = useRef(false);
  /** Stage-9 factory waits until the sun-catch apple and coin are collected. */
  const tutorialSunRewardArmedRef = useRef(false);
  useEffect(() => { stateRef.current = state; }, [state]);

  /** Keep stateRef in sync immediately so overlapping async writes cannot clobber each other. */
  function commitState(next: UserState) {
    stateRef.current = next;
    onStateChange(next);
    notifyEconomyV2DebugSnapshot();
  }

  /** False when this v3 snapshot committed before the one already stored. */
  function energySnapshotIsCurrent(
    state: UserState,
    incoming: UserState["game"]["v3Roots"],
  ): boolean {
    if (incoming == null) return true;
    return economyV3SnapshotSupersedes(state.game.v3Roots, incoming);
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
        if ((Number(next.game.v2Excess?.excessSeconds) || 0) <= 0) {
          debugStagedCellSecondsRef.current = 0;
          setDebugStagedCellSeconds(0);
        }
        if (nextSession?.active !== true) {
          excessFinishGuardRef.current.reset();
          setMetelkaFinishError(null);
        }
      },
      onDebugExcessCellsAdded: (seconds) => {
        const excess = stateRef.current.game.v2Excess;
        if (excess?.session?.active === true) return;
        const live = dvorishcheColumnLiveSeconds(
          excess,
          Math.max(0, Number(excess?.excessElapsedMs) || 0),
        );
        const natural = Math.max(
          0,
          live - Math.floor(metelkaReserveSecondsRef.current),
        );
        const accept = acceptDebugExcessCellSeconds({
          naturalRemaining: natural,
          alreadyStaged: debugStagedCellSecondsRef.current,
          incoming: seconds,
        });
        if (accept < 1) return;
        const nextStaged = debugStagedCellSecondsRef.current + accept;
        debugStagedCellSecondsRef.current = nextStaged;
        setDebugStagedCellSeconds(nextStaged);
      },
      onDebugExcessCellsReset: () => {
        debugStagedCellSecondsRef.current = 0;
        setDebugStagedCellSeconds(0);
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
        const prevFromXp = calcLevel(cur.game.playerXP ?? 0);
        const playerXP = Math.max(0, Math.floor(Number(patch.playerXP) || 0));
        const playerLevel = calcLevel(playerXP);
        const xpDelta = playerXP - (cur.game.playerXP ?? 0);
        prevLevelRef.current = Math.max(prevLevelRef.current, playerLevel);
        commitState({
          ...cur,
          game: {
            ...cur.game,
            playerXP,
            playerLevel,
          },
        });
        // Keep prevLevelRef in sync so the playerLevel effect does not double-fire.
        if (xpDelta > 0) setXpGainAmount(xpDelta);
        if (playerLevel > prevFromXp) {
          setLevelUpData({ level: playerLevel });
        }
      },
      onApplesApplied: ({ totalApples }) => {
        const cur = stateRef.current;
        const apples = Math.max(0, Math.floor(Number(totalApples) || 0));
        const wh = cur.game.warehouse;
        const next = wh
          ? applyWarehouseToState(cur, {
              ...wh,
              apples,
              used: apples + (wh.juice ?? 0) + (wh.gearCount ?? 0),
            })
          : {
              ...cur,
              game: { ...cur.game, totalApples: apples },
            };
        commitState(next);
        setTotalApples(apples);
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
  const prevLevelRef = useRef(calcLevel(state.game.playerXP ?? 0));
  const skillScoreRef = useRef<number>(0);
  const waterScoreRef = useRef<number>(0);
  const sunScoreRef = useRef<number>(0);
  const fertilizerScoreRef = useRef<number>(0);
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
  const [juiceGainAnchor, setJuiceGainAnchor] = useState<{
    x: number;
    y: number;
    above?: boolean;
  } | null>(null);
  const [warehouseGearGainPopup, setWarehouseGearGainPopup] = useState(0);
  const [warehouseGearGainLabel, setWarehouseGearGainLabel] = useState("");
  const [warehouseGearGainAnchor, setWarehouseGearGainAnchor] = useState<{
    x: number;
    y: number;
    above?: boolean;
  } | null>(null);
  const [displayedGearProgress, setDisplayedGearProgress] = useState(() =>
    displayGearProgressPercent(
      parseWarehousePublic(state.game.warehouse).gearProgress,
    ),
  );
  const [displayedJuiceProgress, setDisplayedJuiceProgress] = useState(() =>
    displayJuiceProgressPercent(
      parseFactoryPublic(state.game.factory).juiceProgress,
    ),
  );
  /** Hold the sky gear fill until fertilizer «Уход» — finish must not jump it. */
  const gearProgressHoldRef = useRef(false);
  /** Hold the factory juice fill until the juice token is collected. */
  const juiceProgressHoldRef = useRef(false);
  const liveWarehouseGearPct = displayGearProgressPercent(
    parseWarehousePublic(state.game.warehouse).gearProgress,
  );
  useEffect(() => {
    if (gearProgressHoldRef.current) return;
    setDisplayedGearProgress(liveWarehouseGearPct);
  }, [liveWarehouseGearPct]);
  const liveJuicePct = displayJuiceProgressPercent(
    parseFactoryPublic(state.game.factory).juiceProgress,
  );
  useEffect(() => {
    if (juiceProgressHoldRef.current) return;
    setDisplayedJuiceProgress(liveJuicePct);
  }, [liveJuicePct]);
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
      clearRewardCreditTimersRef.current();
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

  useEffect(() => {
    if (!autoClaimedOnLoadRef.current && hasPendingInit && !midCareInit) {
      // Never auto-claim while the tutorial is active — pending must stay empty there.
      if (!tutorialDone) {
        autoClaimedOnLoadRef.current = true;
        return;
      }
      autoClaimedOnLoadRef.current = true;
      const total = (state.game.pendingBaseReward ?? 0) + (state.game.pendingBonusReward ?? 0);
      setTimeout(() => {
        if (total > 0) {
          const generation = beginRewardCredit("coin");
          setLastIncomeAmount(total);
          // На перезагрузке показываем только доход (без яблок — количество неизвестно)
          setApplePopupCount(0);
          setIncomePopupKey((k) => k + 1);
          setShowIncomePopup(true);
          if (incomePopupHideRef.current != null) {
            clearTimeout(incomePopupHideRef.current);
          }
          incomePopupHideRef.current = setTimeout(() => {
            incomePopupHideRef.current = null;
            if (rewardCreditPlaybackRef.current.generation !== generation) return;
            rewardCreditPlaybackRef.current = completeRewardCreditPlayback(
              rewardCreditPlaybackRef.current,
              generation,
            );
            setRewardCreditKind(null);
            setShowIncomePopup(false);
          }, 1500);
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
  const sproutPlanted = tutorialDone === true || game.sproutPlanted === true;
  const tutorialTreeBuilt =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    appleTreeStep &&
    sproutPlanted;
  const tutorialNavSnap = (): TutorialNavSnapshot => ({
    farmerSpeechIndex,
    vaultPlaced,
    stage4VaultClosed,
    warehousePlaced,
    warehouseTourPhase,
    warehouseTourIndex,
    redistributeSpeechIndex,
    stage7CapitalMoved: (Number(farmCapital.storage) || 0) > 0,
    warehouseRocketUsed,
    fertilizerRootSeconds: Math.max(
      0,
      Number(game.v3Roots?.roots?.fertilizer?.seconds) || 0,
    ),
    fertilizerReserveSeconds: Math.max(
      0,
      Number(game.v3Roots?.reserves?.fertilizer?.seconds) || 0,
    ),
    sproutPlanted,
    tutorialTreeBuilt,
    appleSpeechIndex,
    stage8CapitalMoved: (Number(farmCapital.tree) || 0) > 0,
    stage8TreeOpened,
    factorySpeechIndex,
    factoryBuildStep,
    stage9FactoryFunded: (Number(farmCapital.juice) || 0) > 0,
    dvorishcheSpeechIndex,
    dvorishcheBuildStep,
    rewardsOpen:
      showApples ||
      showFactoryJuiceToken ||
      showWarehouseGearToken ||
      (game.pendingBaseReward ?? 0) > 0 ||
      (game.pendingBonusReward ?? 0) > 0,
    metelkaClaimBlocked:
      isMetelkaPendingClaimable(game.metelkaPendingReward) || metelkaClaimBusy,
    navHoldSpeech,
    buildingId: tutorialBuild?.id ?? null,
  });
  useLayoutEffect(() => {
    if (tutorialDone || tutorialStep !== "plant-sprout") return;
    const snap = tutorialNavSnap();
    const speech = tutorialSpeechNumber(snap);
    const suppressed = autoSkipSpeechRef.current === speech;
    const move = tutorialAutoMove(snap, suppressed);
    if (!move) return;
    if (tutorialVaultCloseHoldsSpeech(speech, fieldMode === "vault")) return;
    const next = tutorialSnapshotAfter(snap, move);
    const armSkip = () => {
      autoSkipSpeechRef.current = tutorialActionReady(next)
        ? tutorialSpeechNumber(next)
        : null;
    };
    if (move.kind === "farmer") {
      armSkip();
      setFarmerSpeechIndex((index) => (index === snap.farmerSpeechIndex ? move.index : index));
      return;
    }
    if (move.kind === "tour-start") {
      if (!warehousePlaced || tutorialBuild?.id === "warehouse") return;
      armSkip();
      setWarehouseTourPhase("ready");
      setWarehouseTourIndex(0);
      return;
    }
    if (move.kind === "redistribute") {
      if (move.index === 1 && redistributeSpeechIndex === 0 && !snap.stage7CapitalMoved) return;
      if (move.index === 3) {
        armSkip();
        setRedistributeSpeechIndex((index) =>
          index === V3_TUTORIAL_ROCKET_SPEECH_INDEX ? V3_TUTORIAL_GEAR_BRIEF_INDEX : index,
        );
        return;
      }
      armSkip();
      setRedistributeSpeechIndex((index) => (index === snap.redistributeSpeechIndex ? move.index : index));
      return;
    }
    if (move.kind === "phase-done") {
      if (!sproutPlanted || tutorialBuild?.id === "tree") return;
      armSkip();
      setWarehouseTourPhase("done");
      return;
    }
    if (move.kind === "apple") {
      if (move.index === 1 && appleSpeechIndex === 0 && !snap.stage8CapitalMoved) return;
      armSkip();
      setAppleSpeechIndex((index) => (index === snap.appleSpeechIndex ? move.index : index));
      return;
    }
    if (move.kind === "factory") {
      if (factorySpeechIndex === 1 && !stage9FactoryFunded && !snap.stage9FactoryFunded) return;
      if (move.index === 1 && !factoryBuildStep) return;
      armSkip();
      setFactorySpeechIndex((index) => (index === snap.factorySpeechIndex ? move.index : index));
      return;
    }
    if (move.kind === "yard") {
      if (!dvorishcheBuildStep) return;
      if (tutorialBuild?.id === "dvorishche") return;
      armSkip();
      setDvorishcheSpeechIndex(1);
    }
  }, [
    tutorialDone,
    tutorialStep,
    farmerSpeechIndex,
    vaultPlaced,
    stage4VaultClosed,
    warehousePlaced,
    warehouseTourPhase,
    warehouseTourIndex,
    redistributeSpeechIndex,
    warehouseRocketUsed,
    sproutPlanted,
    tutorialTreeBuilt,
    appleSpeechIndex,
    stage8TreeOpened,
    factorySpeechIndex,
    factoryBuildStep,
    dvorishcheSpeechIndex,
    dvorishcheBuildStep,
    navHoldSpeech,
    fieldMode,
    tutorialBuild,
    showApples,
    showFactoryJuiceToken,
    showWarehouseGearToken,
    farmCapital.storage,
    farmCapital.tree,
    farmCapital.juice,
    game.v3Roots,
    game.pendingBaseReward,
    game.pendingBonusReward,
    game.metelkaPendingReward,
    metelkaClaimBusy,
  ]);
  useEffect(() => {
    if (tutorialDone || tutorialStep !== "plant-sprout") return;
    if (sproutPlanted) return;
    if (warehouseTourPhase === "done" && appleTreeStep) {
      setWarehouseTourPhase("redistribute");
      setRedistributeSpeechIndex(V3_TUTORIAL_GEAR_REWARD_INDEX);
      return;
    }
    if (warehouseTourPhase !== "redistribute") return;
    if (redistributeSpeechIndex !== V3_TUTORIAL_GEAR_REWARD_INDEX) return;
    if (appleTreeStep) return;
    if (
      tutorialNextLotBlocked({
        rewardsVisible:
          showWarehouseGearToken || showApples || showFactoryJuiceToken,
        rewardAnimating: rewardCreditKind != null,
        pendingReward:
          (game.pendingBaseReward ?? 0) > 0 ||
          (game.pendingBonusReward ?? 0) > 0,
      })
    ) {
      return;
    }
    setAppleTreeStep(true);
  }, [
    tutorialDone,
    tutorialStep,
    sproutPlanted,
    warehouseTourPhase,
    redistributeSpeechIndex,
    appleTreeStep,
    showWarehouseGearToken,
    showApples,
    showFactoryJuiceToken,
    rewardCreditKind,
    game.pendingBaseReward,
    game.pendingBonusReward,
  ]);
  const treeBuiltOnLoadRef = useRef(sproutPlanted);
  /** Fade only after the hammer bar. A refresh already has the tree. */
  const treePhase = buildPhase("tree", tutorialTreeBuilt, treeBuiltOnLoadRef.current);
  const treeAppear = treePhase === "revealing";
  const treeStageEnteredRef = useRef(false);
  const skipTreeStageEnter =
    treeAppear ||
    (treeBuiltOnLoadRef.current && !treeStageEnteredRef.current);
  if (sproutPlanted) treeStageEnteredRef.current = true;
  const treeAppearStyle: CSSProperties | undefined = tutorialBuildHostStyle(
    treePhase,
    treeAppear ? tutorialBuildRevealStyle() : undefined,
  );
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
    if (tutorialDone || stage4VaultClosed) return;
    if (tutorialStep !== "plant-sprout" || farmerSpeechIndex !== 3) return;
    if (warehouseTourPhase !== "idle") return;
    if (viewMode === "vault") {
      stage4VaultOpenedRef.current = true;
      return;
    }
    if (!stage4VaultOpenedRef.current) return;
    setStage4VaultClosed(true);
  }, [
    viewMode,
    tutorialDone,
    tutorialStep,
    farmerSpeechIndex,
    warehouseTourPhase,
    stage4VaultClosed,
  ]);
  useEffect(() => {
    if (viewMode !== "vault") return;
    if (tutorialDone || warehouseTourPhase !== "done" || !tutorialTreeBuilt) return;
    if (appleSpeechIndex !== 0 || stage8TransferArmed) return;
    setStage8TransferArmed(true);
  }, [
    viewMode,
    tutorialDone,
    warehouseTourPhase,
    tutorialTreeBuilt,
    appleSpeechIndex,
    stage8TransferArmed,
  ]);
  useEffect(() => {
    if (viewMode !== "care" || skyHudClosed || suppressCareSky) return;
    if (tutorialDone || warehouseTourPhase !== "done" || !tutorialTreeBuilt) return;
    if (appleSpeechIndex !== 1 || stage8TreeOpened) return;
    setStage8TreeOpened(true);
  }, [
    viewMode,
    skyHudClosed,
    suppressCareSky,
    tutorialDone,
    warehouseTourPhase,
    tutorialTreeBuilt,
    appleSpeechIndex,
    stage8TreeOpened,
  ]);
  useEffect(() => {
    if (tutorialDone || appleSpeechIndex !== 2) return;
    if (game.v3Roots?.careCycle?.activities?.sun?.completed !== true) return;
    unfreezeTutorialTreeClock();
  }, [tutorialDone, appleSpeechIndex, game.v3Roots?.careCycle?.activities?.sun?.completed]);
  // Stage 9 after the sun reward is collected. A reload with no tokens left still opens it once.
  useEffect(() => {
    if (tutorialDone || factoryBuildStep || factorySpeechIndex >= 0) return;
    if (
      tutorialNextLotBlocked({
        rewardsVisible:
          showApples || showFactoryJuiceToken || showWarehouseGearToken,
        rewardAnimating: rewardCreditKind != null,
        pendingReward:
          (game.pendingBaseReward ?? 0) > 0 ||
          (game.pendingBonusReward ?? 0) > 0,
      })
    ) {
      return;
    }
    if (tutorialSunRewardArmedRef.current) {
      openTutorialFactoryAfterSunReward();
      return;
    }
    if (tutorialStep !== "plant-sprout" || warehouseTourPhase !== "done") return;
    if (!tutorialTreeBuilt || appleSpeechIndex !== 2) return;
    if (game.v3Roots?.careCycle?.activities?.sun?.completed !== true) return;
    setFactorySpeechIndex(0);
  }, [
    tutorialDone,
    factoryBuildStep,
    factorySpeechIndex,
    tutorialStep,
    warehouseTourPhase,
    tutorialTreeBuilt,
    appleSpeechIndex,
    showApples,
    showFactoryJuiceToken,
    showWarehouseGearToken,
    rewardCreditKind,
    game.pendingBaseReward,
    game.pendingBonusReward,
    game.v3Roots?.careCycle?.activities?.sun?.completed,
  ]);
  // A transfer speech stays open while its object is at 0. Any amount above 0 is enough.
  useEffect(() => {
    const moved = (Number(farmCapital.tree) || 0) > 0;
    setStage8CapitalMoved((current) => (current === moved ? current : moved));
  }, [farmCapital.tree]);
  useEffect(() => {
    const funded = (Number(farmCapital.juice) || 0) > 0;
    setStage9FactoryFunded((current) => (current === funded ? current : funded));
  }, [farmCapital.juice]);
  useEffect(() => {
    if (tutorialDone || factorySpeechIndex !== 1 || !stage9SpeechClosed) return;
    setStage9SpeechClosed(false);
  }, [tutorialDone, factorySpeechIndex, stage9SpeechClosed]);
  const warehouseTourOpen =
    warehouseTourPhase === "ready" && viewMode === "warehouse";
  const tutorialWarehouseOpen =
    viewMode === "warehouse" &&
    (warehouseTourPhase === "ready" ||
      warehouseTourPhase === "redistribute" ||
      (warehouseTourPhase === "idle" && warehousePlaced));
  const warehouseTourBeat = warehouseTourOpen
    ? V3_WAREHOUSE_TOUR_BEATS[warehouseTourIndex] ?? "capital"
    : warehouseTourPhase === "redistribute" &&
        redistributeSpeechIndex === 1 &&
        viewMode === "warehouse"
      ? "accel"
      : null;
  /** Warehouse, tree and factory speeches: the named object must not be left at 0. */
  const stage7CapitalMoved = (Number(farmCapital.storage) || 0) > 0;
  useEffect(() => {
    if (warehouseTourPhase === "redistribute" && viewMode === "warehouse") {
      setStage7WarehouseOpened(true);
    }
  }, [warehouseTourPhase, viewMode]);
  useEffect(() => {
    if (!tutorialTreeBuilt) return;
    markTutorialTreeBuilt();
    if ((Number(farmCapital.tree) || 0) > 0) {
      markTutorialTreeCapital(farmCapital.tree);
    }
  }, [tutorialTreeBuilt, farmCapital.tree]);
  useEffect(() => {
    if (tutorialDone || !factoryBuildStep) return;
    markTutorialFactoryBuilt();
    if ((Number(farmCapital.juice) || 0) > 0) {
      markTutorialFactoryCapital(farmCapital.juice);
    }
  }, [tutorialDone, factoryBuildStep, farmCapital.juice]);
  const tutorialObjectWindowOpen =
    viewMode === "vault" ||
    (viewMode === "care" &&
      tutorialTreeBuilt &&
      !skyHudClosed &&
      !suppressCareSky) ||
    ((viewMode === "warehouse" ||
      viewMode === "factory" ||
      viewMode === "dvorishche") &&
      !skyHudClosed &&
      !suppressCareSky);
  /**
   * One gate for every replica: an open vault, warehouse, tree, factory, or
   * yard window removes Max and his arrows. Closing the window reads the
   * live step again, so a finished action does not restore the old line.
   */
  const tutorialSpeechCovered = tutorialObjectWindowOpen;
  useEffect(() => {
    if (viewMode !== "warehouse" || skyHudClosed) {
      setWarehouseStockOpen(false);
      clearWarehouseCapacityGain();
    }
  }, [viewMode, skyHudClosed]);
  function closeInterfaceWindows() {
    setShowDepositInfo(false);
    setShowFieldGuide(false);
    setShowXpHistory(false);
    setShowAchievements(false);
    setShowLevelModal(false);
    setAccountReset((n) => n + 1);
  }
  /**
   * Same branches as each window's X. Does not start or finish an activity,
   * confirm a result, collect a token, or move the tutorial.
   */
  function closeSkyLikeWindowX() {
    const tutorialPlant = !tutorialDone && tutorialStep === "plant-sprout";
    if (!skyHudClosed && viewMode === "dvorishche") {
      if (tutorialPlant) {
        setSuppressCareSky(true);
        setFieldMode("care");
      }
      setSkyHudClosed(true);
      return;
    }
    if (!skyHudClosed && viewMode === "factory") {
      if (tutorialPlant) {
        setSuppressCareSky(true);
        setFieldMode("care");
      }
      setSkyHudClosed(true);
      return;
    }
    if (!skyHudClosed && viewMode === "warehouse" && !suppressCareSky) {
      if (tutorialPlant) {
        setSuppressCareSky(true);
        setWarehouseStockOpen(false);
        clearWarehouseCapacityGain();
        setFieldMode("care");
      }
      setSkyHudClosed(true);
      return;
    }
    if (!skyHudClosed && viewMode === "care") {
      setSkyHudClosed(true);
      return;
    }
    closeObjectWindowForInterface();
  }
  function closeWindowsForDebug(): DebugPanelDecision {
    const message = debugOpenBlockedReason({
      minigame: activeMinigame != null,
      cleaning: excessCleaning,
      resultOpen: metelkaResultOpen,
    });
    if (message) return { ok: false, message };
    setDebugCut(true);
    setSkyHiddenInstant(true);
    closeSkyLikeWindowX();
    closeInterfaceWindows();
    setShowStreakWidget(false);
    return { ok: true };
  }
  prepareDebugOpenRef.current = closeWindowsForDebug;
  function closeObjectWindowForInterface() {
    setSkyHudClosed(true);
    if (viewMode === "vault" && canExitVault(excessCleaning)) {
      setSuppressCareSky(true);
      setWarehouseStockOpen(false);
      clearWarehouseCapacityGain();
      setFieldMode("care");
    }
  }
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
  const flaskChrome = v3ObjectFlaskChrome({
    accent: skyChromeAccent,
    capital: Number(viewCapital) || 0,
    grey: flaskGrey,
  });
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
   * Yard grey flask projects financial time only after every object that
   * holds capital is full. Opening the yard must not start seconds while
   * that object still has room.
   */
  const dvorishcheGreyFlaskMinting = flaskGrey && financialMintingLive;
  const excessLiveElapsedMs = readMetelkaFinancialLiveMs({
    serverElapsedMs: Math.max(0, Number(game.v2Excess?.excessElapsedMs) || 0),
    minting: financialMintingLive || dvorishcheGreyFlaskMinting,
    nowMs: now,
  });
  const yardEnergyCloud = dvorishcheEnergyCloudParts({
    excess: game.v2Excess,
    reserveSeconds: metelkaReserveSeconds,
    elapsedMs: excessLiveElapsedMs,
  });
  const yardUncollectedSeconds = yardCellSeconds({
    naturalRemaining: dvorishcheColumnRemainingSeconds(
      game.v2Excess,
      metelkaReserveSeconds,
      excessLiveElapsedMs,
    ),
    staged:
      game.v2Excess?.session?.active === true ? 0 : debugStagedCellSeconds,
  });
  function transferTutorialYardCell(seconds: number): boolean {
    const pool = tutorialYardCellSecondsRef.current;
    if (pool == null || actionLoading) return false;
    const take = Math.min(pool, Math.max(0, Math.floor(seconds)));
    if (take < 1) return false;
    const nextPool = pool - take;
    tutorialYardCellSecondsRef.current = nextPool;
    setTutorialYardCellSeconds(nextPool);
    saveTutorialYardCellSeconds(nextPool);
    const nextReserve = metelkaReserveSecondsRef.current + take;
    metelkaReserveSecondsRef.current = nextReserve;
    setExcessTransferHoldSeconds(take);
    setMetelkaReserveSeconds(nextReserve);
    setMetelkaDisplaySeconds(nextReserve);
    setExcessTransferring(true);
    window.setTimeout(() => {
      setExcessTransferring(false);
      setExcessTransferHoldSeconds(0);
    }, 700);
    return true;
  }
  function transferDvorishcheExcessToMetelka(seconds?: number) {
    if (tutorialYardCellSecondsRef.current != null) {
      const requested = Math.floor(Number(seconds));
      if (!Number.isFinite(requested) || requested < 1) return false;
      return transferTutorialYardCell(requested);
    }
    const excess = stateRef.current.game.v2Excess;
    const reserve = metelkaReserveSecondsRef.current;
    const naturalRemaining = dvorishcheColumnRemainingSeconds(
      excess,
      reserve,
      excessLiveElapsedMs,
    );
    const stagedNow =
      excess?.session?.active === true ? 0 : debugStagedCellSecondsRef.current;
    const available = yardCellSeconds({
      naturalRemaining,
      staged: stagedNow,
    });
    if (
      !canTransferDvorishcheExcess({
        remainingSeconds: available,
        cleaning: isExcessCleaningMode(excess),
        busy: actionLoading,
      })
    ) {
      return false;
    }
    const requested = Math.floor(Number(seconds));
    const take =
      Number.isFinite(requested) && requested >= 1
        ? Math.min(available, requested)
        : available;
    if (take < 1) return false;
    const split = splitDebugCellCollect({
      naturalRemaining,
      staged: stagedNow,
      take,
    });
    const nextReserve = reserve + split.fromNatural + split.fromStaged;
    debugStagedCellSecondsRef.current = split.nextStaged;
    setDebugStagedCellSeconds(split.nextStaged);
    metelkaReserveSecondsRef.current = nextReserve;
    // Always fly `+X с` like Care roots — even under reduced
    // motion the cream pill still sits above Metelka.
    setExcessTransferHoldSeconds(take);
    setMetelkaReserveSeconds(nextReserve);
    setMetelkaDisplaySeconds(nextReserve);
    setExcessTransferring(true);
    return true;
  }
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
    if (!financialMintingLive) return;
    // Excess seconds advance only after capital-backed presets are full.
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [financialMintingLive]);

  const [farmCapitalBusy, setFarmCapitalBusy] = useState(false);
  const [warehouseBusy, setWarehouseBusy] = useState(false);
  const [plantSproutBusy, setPlantSproutBusy] = useState(false);
  const [sproutRising, setSproutRising] = useState(false);
  const plantLockRef = useRef(false);
  const plantRevealTimersRef = useRef<number[]>([]);
  /** Holds the farmer card while the sprout rise plays. */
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
      }, sproutPlantHintStartMs()),
    );
  }

  async function handlePlantSprout() {
    if (plantLockRef.current || plantSproutBusy || sproutPlanted) return;
    plantLockRef.current = true;
    setPlantSproutBusy(true);
    // The tutorial apple tree fades in like the safe and the warehouse.
    if (appleTreeStep) {
      if (tutorialBuildRef.current) {
        plantLockRef.current = false;
        setPlantSproutBusy(false);
        return;
      }
      try {
        const res = await api.plantTutorialSprout();
        markTutorialTreeBuilt();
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
        startTutorialBuild("tree");
      } catch (err) {
        console.warn("[tutorial] plant sprout API failed", err);
      } finally {
        plantLockRef.current = false;
        setPlantSproutBusy(false);
      }
      return;
    }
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
      const base = applyCycleDurationDeltaCommit(
        stateRef.current,
        res.cycleDurationDelta,
      );
      if (
        !tutorialDoneRef.current &&
        (Number(res.farmCapital?.storage) || 0) > 0
      ) {
        markTutorialWarehouseCapital(res.farmCapital.storage);
      }
      if (
        !tutorialDoneRef.current &&
        (Number(res.farmCapital?.tree) || 0) > 0
      ) {
        markTutorialTreeCapital(res.farmCapital.tree);
      }
      if (
        !tutorialDoneRef.current &&
        (Number(res.farmCapital?.juice) || 0) > 0
      ) {
        markTutorialFactoryCapital(res.farmCapital.juice);
      }
      commitState({
        ...base,
        balances: {
          ...base.balances,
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

  async function handleCollectWarehouseEnergyCell(seconds: number) {
    if (warehouseCellCollectRef.current) return;
    warehouseCellCollectRef.current = true;
    try {
      const preserveFertilizerRow =
        !tutorialDone &&
        tutorialStep === "plant-sprout" &&
        warehouseTourPhase === "redistribute" &&
        redistributeSpeechIndex === V3_TUTORIAL_ROCKET_SPEECH_INDEX;
      const res = await api.transferV3RootSegment(
        "fertilizer",
        seconds,
        preserveFertilizerRow,
      );
      const next = applyEconomyV3RootsToState(stateRef.current, res.v3Roots);
      if (next === stateRef.current) return;
      commitState(
        res.excess == null
          ? next
          : {
              ...next,
              game: {
                ...next.game,
                v2Excess: normalizeV2Excess(res.excess),
              },
            },
      );
    } finally {
      warehouseCellCollectRef.current = false;
    }
  }

  async function handleTutorialWarehouseBoost() {
    if (tutorialWarehouseBoostRef.current) return;
    tutorialWarehouseBoostRef.current = true;
    setWarehouseRocketUsed(true);
    try {
      const res = await api.boostTutorialWarehouse();
      commitState(applyEconomyV3RootsToState(stateRef.current, res.v3Roots));
      setWarehouseBoostLanded(true);
    } catch (err) {
      setWarehouseRocketUsed(false);
      throw err;
    } finally {
      tutorialWarehouseBoostRef.current = false;
    }
  }

  async function handleTutorialAppleBoost() {
    if (tutorialAppleBoostRef.current) return;
    tutorialAppleBoostRef.current = true;
    try {
      const res = await api.boostTutorialApple();
      commitState(applyEconomyV3RootsToState(stateRef.current, res.v3Roots));
      setAppleBoostLanded(true);
    } finally {
      tutorialAppleBoostRef.current = false;
    }
  }

  async function handleTutorialFactoryBoost() {
    if (tutorialFactoryBoostRef.current) return;
    tutorialFactoryBoostRef.current = true;
    setFactoryRocketUsed(true);
    try {
      const res = await api.boostTutorialFactory();
      commitState(applyEconomyV3RootsToState(stateRef.current, res.v3Roots));
      setFactoryBoostLanded(true);
    } catch (err) {
      setFactoryRocketUsed(false);
      throw err;
    } finally {
      tutorialFactoryBoostRef.current = false;
    }
  }

  async function handleCollectAppleEnergyCell(seconds: number) {
    if (appleCellCollectRef.current) return;
    appleCellCollectRef.current = true;
    try {
      const res = await api.transferV3RootSegment("sun", seconds, false, (
        !tutorialDone &&
        tutorialStep === "plant-sprout" &&
        warehouseTourPhase === "done" &&
        tutorialTreeBuilt &&
        appleSpeechIndex === 2
      ));
      const next = applyEconomyV3RootsToState(stateRef.current, res.v3Roots);
      if (next === stateRef.current) return;
      commitState(
        res.excess == null
          ? next
          : {
              ...next,
              game: {
                ...next.game,
                v2Excess: normalizeV2Excess(res.excess),
              },
            },
      );
    } finally {
      appleCellCollectRef.current = false;
    }
  }

  async function handleCollectFactoryEnergyCell(seconds: number) {
    if (factoryCellCollectRef.current) return;
    factoryCellCollectRef.current = true;
    try {
      const res = await api.transferV3RootSegment("water", seconds);
      const next = applyEconomyV3RootsToState(stateRef.current, res.v3Roots);
      if (next === stateRef.current) return;
      commitState(
        res.excess == null
          ? next
          : {
              ...next,
              game: {
                ...next.game,
                v2Excess: normalizeV2Excess(res.excess),
              },
            },
      );
    } finally {
      factoryCellCollectRef.current = false;
    }
  }

  // Cleaning needs the Metelka row — reopen the sky HUD and unmask the wipe.
  useEffect(() => {
    if (excessCleaning) {
      setUndergroundRootsMasked(false);
      setSuppressCareSky(false);
      revealSkyHud();
    }
  }, [excessCleaning]);

  const [excessAckBusy, setExcessAckBusy] = useState(false);
  const sawMetelkaSessionRef = useRef(false);
  const metelkaCaughtRef = useRef(0);
  const [metelkaResultDismissed, setMetelkaResultDismissed] = useState(false);
  const [yardResultPanelDismissed, setYardResultPanelDismissed] =
    useState(false);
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

  /**
   * Seconds moved onto «Накоплено» are client-only. A Metelka attempt spends
   * that pile; the server deducts its snapshot on finish and does not echo
   * the bar. Drop it here so the yard matches a reload.
   */
  function clearSpentMetelkaCollectedSeconds() {
    metelkaReserveSecondsRef.current = 0;
    metelkaDisplaySecondsRef.current = 0;
    setMetelkaReserveSeconds(0);
    setMetelkaDisplaySeconds(0);
    const stored = loadDvorishcheYardUi();
    persistDvorishcheYardUi({
      reserveSeconds: 0,
      fieldMode: stored.fieldMode,
    });
  }

  const excessFinishGuardRef = useRef(
    createExcessFinishGuard(async (sessionKey) => {
      const liveKey = excessSessionFinishKey(
        stateRef.current.game.v2Excess?.session,
      );
      // Debug reset / superseded session — ignore without locking.
      if (liveKey !== sessionKey) return;

      const keepFinish = (
        responsePending: Parameters<typeof normalizeMetelkaPendingReward>[0],
      ) =>
        shouldKeepLateMetelkaFinish({
          liveSessionKey: excessSessionFinishKey(
            stateRef.current.game.v2Excess?.session,
          ),
          requestedSessionKey: sessionKey,
          localPending: stateRef.current.game.metelkaPendingReward,
          responsePending,
        });

      const applyFinishSuccess = (input: {
        excess: ReturnType<typeof normalizeV2Excess>;
        metelkaPendingReward?: Parameters<
          typeof normalizeMetelkaPendingReward
        >[0];
        balances?: { balance: number; earned: number };
      }) => {
        // A poll may already have cleared the session. Still store this
        // attempt's reward; a different live attempt is left alone.
        if (!keepFinish(input.metelkaPendingReward)) {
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
        clearSpentMetelkaCollectedSeconds();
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
        // Timer and the close button share this path. The result card stays
        // up; confirming it reveals the coin and, in the lesson, the next line.
        revealTutorialFarmCompleteSpeech();
      };

      try {
        const res = await api.finishEconomyV2ExcessSession();
        if (!keepFinish(res.metelkaPendingReward)) {
          return;
        }
        applyFinishSuccess({
          excess: normalizeV2Excess(res.excess),
          metelkaPendingReward: res.metelkaPendingReward,
          balances: res.balances,
        });
      } catch (err) {
        const liveAfterError = excessSessionFinishKey(
          stateRef.current.game.v2Excess?.session,
        );
        // Another attempt replaced this one — do not resync over it.
        if (liveAfterError != null && liveAfterError !== sessionKey) {
          return;
        }
        // Resync: backend may already have closed the session.
        try {
          const data = await api.getState();
          if (!keepFinish(data.game?.metelkaPendingReward)) {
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
        // A rejected close must bring the yard back. Leaving the play hidden
        // while the session is still active freezes the lesson on an empty field.
        metelkaPlayerCloseRef.current = false;
        setMetelkaPlayClosed(false);
        const raw = err instanceof Error ? err.message : "";
        const friendly =
          raw === "" ||
          raw === "Failed to fetch" ||
          raw.startsWith("HTTP ") ||
          raw.startsWith("NetworkError")
            ? "Не удалось завершить уборку. Проверьте связь и нажмите крестик ещё раз."
            : raw;
        throw new Error(friendly);
      }
    }),
  );

  // Bind guard to session identity; reset when idle (not on every tick).
  const excessSessionActive = game.v2Excess?.session?.active === true;
  const excessSessionKey = excessSessionFinishKey(game.v2Excess?.session);
  const metelkaResultAvailable = game.v2Excess?.result?.available === true;
  const metelkaResultVersion = game.v2Excess?.result?.sessionVersion ?? null;
  if (excessSessionActive) {
    sawMetelkaSessionRef.current = true;
    metelkaCaughtRef.current = Math.max(
      0,
      Math.floor(Number(game.v2Excess?.session?.clearedWebCount) || 0),
    );
    if (metelkaResultDismissed) setMetelkaResultDismissed(false);
  }
  const metelkaFinishPanelOpen =
    resolveYardActivitySurface({
      sessionActive: excessSessionActive,
      yardWindowRequested: false,
      pendingClaimable: isMetelkaPendingClaimable(game.metelkaPendingReward),
      resultPanelDismissed: yardResultPanelDismissed,
    }) === "result-panel";
  const metelkaResultOpen =
    metelkaFinishPanelOpen ||
    shouldOpenMetelkaResultOverlay({
      sessionActive: excessSessionActive,
      sawSession: sawMetelkaSessionRef.current,
      dismissed: metelkaResultDismissed,
      resultVersion: metelkaResultVersion,
      resultAvailable: isExcessResultAvailable(game.v2Excess),
    });
  // Hide Max only while cleaning or while a legacy result card is up.
  // A settled pending reward must not keep the last line invisible.
  const tutorialMetelkaCover = excessCleaning || metelkaResultOpen;
  const tutorialActivityCover =
    activeMinigame != null || tutorialMetelkaCover || tutorialGearLaunching;
  function dismissMetelkaResult() {
    sawMetelkaSessionRef.current = false;
    setMetelkaResultDismissed(true);
    setSkyHudClosed(true);
  }
  useEffect(() => {
    if (!metelkaResultOpen) return;
    setSkyHudClosed(true);
  }, [metelkaResultOpen]);
  const metelkaFieldOnly = excessCleaning || metelkaResultOpen;
  const metelkaCaughtFromResult = Math.max(
    0,
    Math.floor(Number(game.v2Excess?.result?.clearedCount) || 0),
  );
  const metelkaCaught = metelkaFinishPanelOpen
    ? yardResultClearedCount({
        pendingCleared: game.metelkaPendingReward?.clearedCount,
        sessionCleared: metelkaCaughtRef.current,
      })
    : metelkaResultAvailable
      ? metelkaCaughtFromResult
      : metelkaCaughtRef.current;
  useEffect(() => {
    if (excessSessionActive) {
      setYardResultPanelDismissed(false);
    }
  }, [excessSessionActive]);

  useEffect(() => {
    if (!isMetelkaPendingClaimable(game.metelkaPendingReward)) {
      setYardResultPanelDismissed(false);
    }
  }, [
    game.metelkaPendingReward?.active,
    game.metelkaPendingReward?.claimToken,
  ]);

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
    if (excessCancelHoldRef.current) return;
    const playerClosed = metelkaPlayerCloseRef.current;
    if (!playerClosed && !shouldRequestExcessFinish(excess)) return;
    const key = excessSessionFinishKey(excess?.session);
    if (key == null) return;
    excessFinishGuardRef.current.requestFinish({
      sessionKey: key,
      force: playerClosed || shouldForceExcessFinish(excess),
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

  // One finish XP animation per claimToken. Moves the badge immediately.
  // The coin claim still persists it; a poll must not snap the number back.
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
    const cur = stateRef.current;
    const nextXp =
      Math.max(0, Math.floor(Number(cur.game.playerXP) || 0)) + xp;
    commitState({
      ...cur,
      game: {
        ...cur.game,
        playerXP: nextXp,
        playerLevel: calcLevel(nextXp),
      },
    });
    setTutorialShowLevelBadge(true);
    setXpFlashAmount(xp);
    setShowXpPopup(true);
    setXpGainAmount(null);
    window.setTimeout(() => {
      setXpGainAmount(xp);
    }, 0);
    window.setTimeout(() => {
      setShowXpPopup(false);
      setXpFlashAmount(null);
    }, 1400);
  }

  function measureMetelkaCoinFlightToVault(): { x: number; y: number } | null {
    const area = gameAreaRef.current;
    if (!area) return null;
    const coin = area.querySelector("[data-metelka-reward-coin-btn]");
    const vault = area.querySelector("[data-vault-field-host]");
    if (!(coin instanceof HTMLElement) || !(vault instanceof HTMLElement)) {
      return null;
    }
    const c = coin.getBoundingClientRect();
    const v = vault.getBoundingClientRect();
    let scale = 1;
    const host = coin.closest(".dvorishche-host");
    if (host instanceof HTMLElement) {
      const transform = getComputedStyle(host).transform;
      if (transform && transform !== "none") {
        const matrix = new DOMMatrix(transform);
        if (matrix.a > 0) scale = matrix.a;
      }
    }
    return {
      x: (v.left + v.width / 2 - (c.left + c.width / 2)) / scale,
      y: (v.top + v.height * 0.42 - (c.top + c.height / 2)) / scale,
    };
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

  const [metelkaPlayClosed, setMetelkaPlayClosed] = useState(false);
  useEffect(() => {
    if (!excessSessionActive) {
      setMetelkaPlayClosed(false);
      metelkaPlayerCloseRef.current = false;
    }
  }, [excessSessionActive]);

  /**
   * Same interrupt as the other activity cards.
   * Close finishes the attempt and opens the same result as the timer.
   * Seconds already put on «Убраться» stay spent.
   */
  function spendTutorialYardAttempt() {
    clearSpentMetelkaCollectedSeconds();
  }

  async function handleCloseMetelka() {
    if (metelkaCloseLockRef.current) return;
    const excess = stateRef.current.game.v2Excess;
    const key = excessSessionFinishKey(excess?.session);
    if (key == null) return;
    if (excessFinishGuardRef.current.getFinishStarted(key)) return;
    metelkaCloseLockRef.current = true;
    setMetelkaPlayClosed(true);
    metelkaPlayerCloseRef.current = true;
    excessCancelHoldRef.current = false;
    excessFinishGuardRef.current.requestFinish({
      sessionKey: key,
      force: true,
    });
    metelkaCloseLockRef.current = false;
  }

  /** Stage 11. The yard activity is over, so Max says the tutorial is finished. */
  function revealTutorialFarmCompleteSpeech() {
    if (tutorialDoneRef.current) return;
    markTutorialYardRewardClaimed();
    setDvorishcheSpeechIndex(V3_TUTORIAL_FARM_COMPLETE_INDEX);
  }

  /**
   * Forward on the last speech. Zeros accumulated energy once on the server.
   * Capital buckets and warehouse stock stay as they are.
   */
  async function finishV3FarmTutorial() {
    if (tutorialDoneRef.current || tutorialFinishInFlightRef.current) return;
    tutorialFinishInFlightRef.current = true;
    const farewellStarted = Date.now();
    const lessonCycle = stateRef.current.game.v3Roots?.careCycle;
    if (lessonCycle?.readyToFinish === true || lessonCycle?.status === "ready") {
      const token = rememberTutorialSettledCareCycle(lessonCycle.startedAt);
      tutorialSettledCycleRef.current = token;
      setTutorialSettledCycleStartedAt(token);
    }
    setTutorialLeave(true);
    try {
      await api.completeV3FarmTutorial();
      clearTutorialPlace();
      clearTutorialWaitClock();
      clearV3RootWaitClocks();
      resetMetelkaFinancialLive();
      resetTutorialWarehouseClock();
      resetTutorialTreeClock();
      resetTutorialFactoryClock();
      clearDvorishcheYardUi();
      tutorialYardCellSecondsRef.current = null;
      setTutorialYardCellSeconds(null);
      metelkaReserveSecondsRef.current = 0;
      setMetelkaReserveSeconds(0);
      setMetelkaDisplaySeconds(0);
      await syncRootsFromServer();
      tutorialDoneRef.current = true;
      setTutorialDone(true);
      const farewellLeft = TUTORIAL_FAREWELL_MS - (Date.now() - farewellStarted);
      if (farewellLeft > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, farewellLeft));
      }
      setTutorialLeave(false);
      checkPendingAchievements();
    } catch (err) {
      tutorialFinishInFlightRef.current = false;
      setTutorialLeave(false);
      if (import.meta.env.DEV) {
        console.warn("[tutorial] farm complete failed", err);
      }
    }
  }

  /** Result card closes onto the yard coin. Claim waits for the click (or the later auto-claim). */
  function revealMetelkaRewardCoin() {
    const pending = stateRef.current.game.metelkaPendingReward;
    const token = metelkaPendingClaimToken(pending);
    if (token == null) return;
    markMetelkaShovelConfirmed(token);
    flashMetelkaFinishXp(pending);
    setMetelkaShovelNonce((n) => n + 1);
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

  // Finish v2 leaves a claimable reward. The «Очищено» panel claims it.

  async function handleClaimMetelkaPendingReward() {
    const pending = stateRef.current.game.metelkaPendingReward;
    const token = metelkaPendingClaimToken(pending);
    if (!token || metelkaClaimBusy || metelkaClaimBusyRef.current) return;
    metelkaClaimBusyRef.current = true;
    setMetelkaClaimBusy(true);
    setMetelkaClaimError(null);
    try {
      const res = await api.claimMetelkaPendingReward(token);
      const cur = stateRef.current;
      const today = new Date().toLocaleDateString("ru-RU");
      const moneyGained = res.moneyGained > 0 ? res.moneyGained : 0;
      const nextHistory =
        moneyGained > 0
          ? [{ date: today, amount: moneyGained, type: "metelka" as const, source: "yard" as const }, ...cur.history].slice(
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
      metelkaClaimedTokenRef.current = token;
      setMetelkaCoinFlight(measureMetelkaCoinFlightToVault());
      pulseRewardCollect("stone-coin");
      const claimedXp = Math.floor(Number(pending?.xpAmount) || 0);
      if (claimedXp > 0 && !hasMetelkaXpAnimationShown(token)) {
        markMetelkaXpAnimationShown(token);
        metelkaXpAnimTokenRef.current = token;
        setTutorialShowLevelBadge(true);
        setXpFlashAmount(claimedXp);
        setShowXpPopup(true);
        setXpGainAmount(claimedXp);
        window.setTimeout(() => {
          setShowXpPopup(false);
          setXpFlashAmount(null);
        }, 1400);
      }
      revealTutorialFarmCompleteSpeech();
      // Reconcile excessAvailable / metelkaCycle with server after local unlock.
      if (tutorialDoneRef.current) {
        void syncRootsFromServer();
      }
      if (moneyGained > 0) {
        playCoinIncomeFeedback(moneyGained, "gold", "dvorishche");
        setHistoryNotif(true);
      }
      const xpBeforeClaim = Math.max(
        0,
        Math.floor(Number(res.playerXp) || 0) -
          Math.floor(Number(res.xpGained) || 0),
      );
      const nextLevel = calcLevel(Math.max(0, Math.floor(Number(res.playerXp) || 0)));
      prevLevelRef.current = Math.max(prevLevelRef.current, nextLevel);
      if (nextLevel > calcLevel(xpBeforeClaim)) {
        setLevelUpData({ level: nextLevel });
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
            metelkaClaimedTokenRef.current = token;
            setMetelkaClaimError(null);
            revealTutorialFarmCompleteSpeech();
            return;
          }
        } catch {
          // keep coin; show message below
        }
      }
      setMetelkaClaimError(metelkaClaimErrorMessage(err));
    } finally {
      metelkaClaimBusyRef.current = false;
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
    if (!metelkaAwaitingClaim || metelkaClaimBusy || metelkaResultOpen) {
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
  }, [
    metelkaAwaitingClaim,
    metelkaClaimBusy,
    metelkaResultOpen,
    metelkaPending?.claimToken,
  ]);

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
    const fromXp = calcLevel(game.playerXP ?? 0);
    if (fromXp > prevLevelRef.current) {
      setLevelUpData({ level: fromXp });
    }
    const syncedLevel = cur > fromXp ? fromXp : Math.max(cur, fromXp);
    prevLevelRef.current = Math.max(prevLevelRef.current, fromXp, syncedLevel);
  }, [game.playerLevel, game.playerXP]);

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

  // Check for claimable achievements (notice on the achievements button)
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
  // After the farm tutorial unlocks, refresh roots so the live countdown can start.
  useEffect(() => {
    if (!useV3RootsUi || !tutorialDone) return;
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
  // Tutorial and live Care both use the stored session duration.
  useEffect(() => {
    if (!useV3RootsUi) return;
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
      const saved = snap.careSession.result ?? null;
      if (
        careRewardPresentedRef.current &&
        careResultRef.current &&
        careResultRef.current.activity === act
      ) {
        return;
      }
      if (!saved || saved.activity !== act) {
        // Older completed session: acknowledge stays available, no invented reward.
        return;
      }
      fillRewardRefsFromCareResult(saved);
      presentStoredCareReward(act);
    }
  }, [game.v3Roots, tutorialDone, tutorialStep]);

  // Stage 7: the gear minigame was already started. Reopen it without a second spend.
  useEffect(() => {
    if (!useV3RootsUi || tutorialDone || tutorialStep !== "plant-sprout") return;
    if (warehouseTourPhase !== "done") return;
    const session = game.v3Roots?.careSession;
    if (session?.activity !== "fertilizer") return;
    if (session.status !== "active" && session.active !== true) return;
    setActiveMinigame((cur) => cur ?? "fertilizer");
  }, [
    game.v3Roots,
    tutorialDone,
    tutorialStep,
    useV3RootsUi,
    warehouseTourPhase,
  ]);

  // Juice is already in the warehouse and the coin is still unclaimed: play it once.
  useEffect(() => {
    if (tutorialDone || tutorialStep !== "plant-sprout") return;
    if (warehouseTourPhase !== "done" || !factoryBuildStep) return;
    if (tutorialFactoryJuiceShownRef.current) return;
    if (showApples || showFactoryJuiceToken) return;
    const gate = tutorialJuiceYardGate({
      factorySpeechIndex,
      dvorishcheSpeechIndex,
      warehouseJuice: warehouse.juice ?? 0,
      pendingRewards:
        (game.pendingBaseReward ?? 0) > 0 || (game.pendingBonusReward ?? 0) > 0,
      rewardsVisible: false,
      minigameOpen: activeMinigame != null,
    });
    if (gate !== "show-reward") return;
    if ((game.pendingBaseReward ?? 0) <= 0) return;
    tutorialFactoryJuiceShownRef.current = true;
    const xp = resolveV3ProductionActivityXp({
      activity: "water",
      v3Roots: game.v3Roots,
    });
    productionPayoutRef.current = {
      xp,
      base: 1,
      bonus: 0,
      playerXp: Math.max(0, Math.floor(Number(game.playerXP) || 0)),
      playerLevel: Math.max(1, Math.floor(Number(game.playerLevel) || 1)),
      gearAward: 0,
      juiceAward: 1,
    };
    lastCompletedActivityRef.current = "water";
    tutorialFactoryRewardRef.current = true;
    setTutorialShowLevelBadge(true);
    setSuppressCareSky(true);
    setFieldMode("care");
    setSkyHudClosed(true);
    handleGoToProductionRewards();
  }, [
    activeMinigame,
    dvorishcheSpeechIndex,
    factoryBuildStep,
    factorySpeechIndex,
    game.pendingBaseReward,
    game.pendingBonusReward,
    game.playerLevel,
    game.playerXP,
    showApples,
    showFactoryJuiceToken,
    tutorialDone,
    tutorialStep,
    warehouse.juice,
    warehouseTourPhase,
  ]);

  // Juice reward already collected: open the yard speech once, without paying again.
  useEffect(() => {
    if (tutorialDone || dvorishcheSpeechIndex >= 0) return;
    if (tutorialStep !== "plant-sprout" || warehouseTourPhase !== "done") return;
    if (!factoryBuildStep) return;
    const gate = tutorialJuiceYardGate({
      factorySpeechIndex,
      dvorishcheSpeechIndex,
      warehouseJuice: warehouse.juice ?? 0,
      pendingRewards:
        (game.pendingBaseReward ?? 0) > 0 || (game.pendingBonusReward ?? 0) > 0,
      rewardsVisible: showApples || showFactoryJuiceToken,
      rewardAnimating: rewardCreditKind != null,
      minigameOpen: activeMinigame != null,
    });
    if (gate !== "open-yard") return;
    if (dvorishcheBuildStep && tutorialBuild?.id !== "dvorishche") {
      autoSkipSpeechRef.current = 19;
    }
    setDvorishcheSpeechIndex(0);
  }, [
    activeMinigame,
    dvorishcheBuildStep,
    dvorishcheSpeechIndex,
    factoryBuildStep,
    factorySpeechIndex,
    game.pendingBaseReward,
    game.pendingBonusReward,
    showApples,
    showFactoryJuiceToken,
    rewardCreditKind,
    tutorialBuild,
    tutorialDone,
    tutorialStep,
    warehouse.juice,
    warehouseTourPhase,
  ]);

  // F5 / reload: Care cycle ready → shovel; finished → preview; claimed → ack (no re-claim).
  useEffect(() => {
    if (!useV3RootsUi) return;
    if (!tutorialDone) return;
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

  /** Top of the field tree, in `.game-area` pixels. The collect chip stays on the field. */
  function measureTreeCreditAnchor(): { x: number; y: number } | null {
    const area = gameAreaRef.current;
    if (!area) return null;
    const target = area.querySelector(".game-tree-wrap");
    if (!target) return null;
    const ar = area.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    return {
      x: tr.left - ar.left + tr.width / 2,
      y: tr.top - ar.top,
    };
  }

  /** Warehouse credits sit above the roof; apple-tree credits sit above the canopy; other closed-sky credits sit to the right; otherwise left of the chest. */
  function measureIncomePopupAnchor(kind: "income" | "gear" = "income"): {
    x: number;
    y: number;
    beside?: boolean;
    above?: boolean;
  } | null {
    const area = gameAreaRef.current;
    if (!area) return null;
    const ar = area.getBoundingClientRect();
    if (kind === "income" && incomePopupPlaceRef.current === "tree") {
      const tree = measureTreeCreditAnchor();
      if (tree) return { ...tree, above: true };
    }
    if (kind === "income" && incomePopupPlaceRef.current === "dvorishche") {
      const host = area.querySelector("[data-dvorishche-host]");
      if (host instanceof HTMLElement) {
        const art = host.querySelector(".dvorishche-field-art") ?? host;
        const ar = area.getBoundingClientRect();
        const rr = art.getBoundingClientRect();
        return {
          x: rr.left - ar.left + rr.width / 2,
          y: rr.top - ar.top,
          above: true,
        };
      }
    }
    if (kind === "income" && incomePopupTone === "stone") {
      const vault = area.querySelector("[data-vault-field-host]");
      if (vault instanceof HTMLElement) {
        const ar = area.getBoundingClientRect();
        const vr = vault.getBoundingClientRect();
        return {
          x: vr.left - ar.left + vr.width / 2,
          y: vr.top - ar.top,
          above: true,
        };
      }
    }
    const fieldHost =
      skyHudClosed && rewardCoinHost === "warehouse"
        ? area.querySelector("[data-apple-basket-host]")
        : skyHudClosed && rewardCoinHost === "factory"
          ? area.querySelector("[data-factory-host]")
          : null;
    const host =
      fieldHost ??
      capitalChestHostRef.current ??
      capitalFlaskHostRef.current;
    if (!host) return null;
    if (fieldHost && rewardCoinHost === "warehouse") {
      const roof = fieldHost.querySelector(".warehouse-field-art") ?? fieldHost;
      const rr = roof.getBoundingClientRect();
      return {
        x: rr.left - ar.left + rr.width / 2,
        y: rr.top - ar.top,
        above: true,
      };
    }
    if (fieldHost && rewardCoinHost === "factory") {
      const art = fieldHost.querySelector(".factory-art-wrap") ?? fieldHost;
      const rr = art.getBoundingClientRect();
      return {
        x: rr.left - ar.left + rr.width / 2,
        y: rr.top - ar.top,
        above: true,
      };
    }
    const hr = host.getBoundingClientRect();
    if (fieldHost) {
      return {
        x: hr.right - ar.left,
        y: hr.top - ar.top + hr.height * 0.42,
        beside: true,
      };
    }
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

  /** Gear credit sits above the warehouse roof while the object window is open. */
  function measureWarehouseGearCreditAnchor(): {
    x: number;
    y: number;
    above: true;
  } | null {
    const area = gameAreaRef.current;
    if (!area) return null;
    const host = area.querySelector("[data-apple-basket-host]");
    if (!(host instanceof HTMLElement)) return null;
    const art = host.querySelector(".warehouse-field-art") ?? host;
    const ar = area.getBoundingClientRect();
    const rr = art.getBoundingClientRect();
    return {
      x: rr.left - ar.left + rr.width / 2,
      y: rr.top - ar.top,
      above: true,
    };
  }

  /** Juice credit sits above the mill, the same way a gear credit sits above the roof. */
  function measureFactoryJuiceCreditAnchor(): {
    x: number;
    y: number;
    above: true;
  } | null {
    const area = gameAreaRef.current;
    if (!area) return null;
    const host = area.querySelector("[data-factory-host]");
    if (!(host instanceof HTMLElement)) return null;
    const art = host.querySelector(".factory-art-wrap") ?? host;
    const ar = area.getBoundingClientRect();
    const rr = art.getBoundingClientRect();
    return {
      x: rr.left - ar.left + rr.width / 2,
      y: rr.top - ar.top,
      above: true,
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

  function clearRewardCreditTimers() {
    rewardCreditPlaybackRef.current = stopRewardCreditPlayback(
      rewardCreditPlaybackRef.current,
    );
    clearIncomeUiHoldTimers();
    if (warehouseGearGainTimerRef.current) {
      clearTimeout(warehouseGearGainTimerRef.current);
      warehouseGearGainTimerRef.current = null;
    }
    if (appleCreditTimerRef.current) {
      clearTimeout(appleCreditTimerRef.current);
      appleCreditTimerRef.current = null;
    }
    if (juiceCreditTimerRef.current) {
      clearTimeout(juiceCreditTimerRef.current);
      juiceCreditTimerRef.current = null;
    }
  }
  clearRewardCreditTimersRef.current = clearRewardCreditTimers;

  function stopRewardCredits() {
    clearRewardCreditTimers();
    setRewardCreditEpoch(rewardCreditPlaybackRef.current.generation);
    setRewardCreditKind(null);
    setShowIncomePopup(false);
    setIncomePopupAnchor(null);
    setIncomeUiHold(false);
    setShowApplePopup(false);
    setAppleProgressGain(0);
    setGearProgressGain(0);
    setWarehouseGearGainPopup(0);
    setWarehouseGearGainLabel("");
    setWarehouseGearGainAnchor(null);
    setJuiceProgressGain(0);
    setJuiceGainPopup(0);
    setJuiceGainAnchor(null);
  }

  /**
   * Latest accrual float replaces whatever is on screen.
   * Coin's hold timer is left running so muting the activity cubes
   * still ends; that timer must not retire a newer float.
   */
  function beginRewardCredit(kind: RewardCreditKind): number {
    const next = startRewardCreditPlayback(rewardCreditPlaybackRef.current, kind);
    rewardCreditPlaybackRef.current = next;
    setRewardCreditEpoch(next.generation);
    setRewardCreditKind(kind);
    if (kind !== "gear") {
      if (warehouseGearGainTimerRef.current) {
        clearTimeout(warehouseGearGainTimerRef.current);
        warehouseGearGainTimerRef.current = null;
      }
      setGearProgressGain(0);
      setWarehouseGearGainPopup(0);
      setWarehouseGearGainLabel("");
      setWarehouseGearGainAnchor(null);
    }
    if (kind !== "apple") {
      if (appleCreditTimerRef.current) {
        clearTimeout(appleCreditTimerRef.current);
        appleCreditTimerRef.current = null;
      }
      setShowApplePopup(false);
      setAppleProgressGain(0);
    }
    if (kind !== "juice") {
      if (juiceCreditTimerRef.current) {
        clearTimeout(juiceCreditTimerRef.current);
        juiceCreditTimerRef.current = null;
      }
      setJuiceGainPopup(0);
      setJuiceGainAnchor(null);
      setJuiceProgressGain(0);
    }
    if (kind !== "coin") {
      setShowIncomePopup(false);
      setIncomePopupAnchor(null);
    }
    return next.generation;
  }

  function retireRewardCredit(generation: number): boolean {
    if (rewardCreditPlaybackRef.current.generation !== generation) return false;
    rewardCreditPlaybackRef.current = completeRewardCreditPlayback(
      rewardCreditPlaybackRef.current,
      generation,
    );
    setRewardCreditKind(null);
    return true;
  }

  /** Hide +₽ flash, then keep muted cubes a beat so post-care exit cannot blink. */
  function scheduleIncomePopupHide(ms = 1500, generation = rewardCreditPlaybackRef.current.generation) {
    clearIncomeUiHoldTimers();
    incomePopupHideRef.current = setTimeout(() => {
      incomePopupHideRef.current = null;
      if (rewardCreditPlaybackRef.current.generation === generation) {
        rewardCreditPlaybackRef.current = completeRewardCreditPlayback(
          rewardCreditPlaybackRef.current,
          generation,
        );
        setRewardCreditKind(null);
        setShowIncomePopup(false);
        setIncomePopupAnchor(null);
      }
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
    place: "tree" | "dvorishche" | null = null,
  ) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return;
    const generation = beginRewardCredit("coin");
    incomePopupPlaceRef.current = place;
    setLastIncomeAmount(n);
    setIncomePopupTone(tone);
    setIncomePopupKey((k) => k + 1);
    setCapitalBumpToken((t) => t + 1);
    // Hold muted activity cubes for the whole flash (claimAll races otherwise).
    setIncomeUiHold(true);
    // Outside the roots wipe-layer — Framer clip-path clips overflow.
    setIncomePopupAnchor(measureIncomePopupAnchor());
    setShowIncomePopup(true);
    scheduleIncomePopupHide(1500, generation);
  }

  // Remeasure after paint — first credit can race before chest host layout settles.
  useLayoutEffect(() => {
    if (!showIncomePopup) return;
    const next = measureIncomePopupAnchor();
    if (next) setIncomePopupAnchor(next);
  }, [showIncomePopup, incomePopupKey]);

  useLayoutEffect(() => {
    if (!showApplePopup) return;
    const next = measureTreeCreditAnchor();
    if (next) setApplePopupAnchor(next);
  }, [showApplePopup, applePopupCount]);

  useLayoutEffect(() => {
    if (!(juiceGainPopup > 0)) return;
    const next = measureFactoryJuiceCreditAnchor();
    if (next) setJuiceGainAnchor(next);
  }, [juiceGainPopup]);

  useLayoutEffect(() => {
    if (!(warehouseGearGainPopup > 0)) return;
    const next = measureWarehouseGearCreditAnchor();
    if (next) setWarehouseGearGainAnchor(next);
  }, [warehouseGearGainPopup]);

  function careRewardRedCount(): number {
    if (applePresentationOnlyRef.current) return 0;
    const awarded = Math.max(0, Math.floor(careAppleAwardRef.current) || 0);
    if (awarded > 0) return awarded;
    const coin = rewardWaveHasIncomeCoinRef.current ? 1 : 0;
    return Math.max(0, appleCountRef.current - coin);
  }

  function claimApplesAndIncome(opts?: { creditRemainingApples?: boolean }) {
    const redsInWave = careRewardRedCount();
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
    const snapshotIncome = careResultRef.current
      ? careResultRef.current.income.base + careResultRef.current.income.bonus
      : null;
    const total =
      snapshotIncome != null
        ? snapshotIncome
        : pendingTotal > 0
          ? pendingTotal
          : scoresTotal;
    // Same beige income popup as Metelka / care income.
    // Only playCoinIncomeFeedback / scheduleIncomePopupHide may clear +₽ —
    // a second setTimeout here raced the hold and flashed active activity cubes.
    // Free energy (0 ₽) must not flash a coin.
    if (total > 0) {
      playCoinIncomeFeedback(
        total,
        "gold",
        rewardCoinHost === "tree" ? "tree" : null,
      );
    }
    if (redsToCredit > 0) {
      applesCreditedThisWaveRef.current += redsToCredit;
      showAppleCredit(redsToCredit, 1500);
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
        openTutorialFactoryAfterSunReward();
        setShowApples(false);
        showApplesRef.current = false;
        collectedAppleIndicesRef.current = [];
        setCollectedAppleIndices([]);
        setFlyingAppleIndices([]);
        finishCareRewardView();
      }, 1400);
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
   * Apple and income coin leave like a warehouse gear: the token fades, then +N rises.
   * Metelka coin: click via MetelkaRewardCoin → onClaim.
   */
  function handleAppleClick(appleIdx: number) {
    if (collectedAppleIndicesRef.current.includes(appleIdx)) return;
    const isCoin =
      rewardWaveHasIncomeCoinRef.current &&
      appleIdx === appleCountRef.current - 1;
    if (!isCoin) {
      playAppleProgressAward();
    }
    pulseRewardCollect(isCoin ? "gold-coin" : "apple");
    // Mark as manually collected so the exit matches a warehouse reward.
    // Ref updates now (idempotent credit); React collected state waits one frame
    // so AnimatePresence exit still sees custom.manual / custom.coin.
    setFlyingAppleIndices((f) => [...f, appleIdx]);
    const next = [...collectedAppleIndicesRef.current, appleIdx];
    collectedAppleIndicesRef.current = next;
    noteCollectedFieldReward({ apple: appleIdx });
    requestAnimationFrame(() => {
      setCollectedAppleIndices([...collectedAppleIndicesRef.current]);
    });

    if (isCoin) {
      // Income only — apples were already credited on sun claim.
      claimApplesAndIncome();
    } else {
      const redsInWave = careRewardRedCount();
      const left = redsInWave - applesCreditedThisWaveRef.current;
      if (left > 0) {
        applesCreditedThisWaveRef.current += left;
        showAppleCredit(left, 1200);
        showAppleProgressGainOnce(1200);
      } else if (applePresentationOnlyRef.current) {
        showAppleProgressGainOnce(1200);
      }
      // If all apples now collected (golden was clicked first), hide overlay
      if (next.length === appleCountRef.current) {
        rewardAppleWaveActiveRef.current = false;
        if (appleAutoCollectTimerRef.current) {
          clearTimeout(appleAutoCollectTimerRef.current);
          appleAutoCollectTimerRef.current = null;
        }
        setTimeout(() => {
          openTutorialFactoryAfterSunReward();
          setShowApples(false);
          showApplesRef.current = false;
          collectedAppleIndicesRef.current = [];
          setCollectedAppleIndices([]);
          setFlyingAppleIndices([]);
          finishCareRewardView();
        }, 1400);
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
    if (!factoryJuiceCollectedRef.current) {
      handleFactoryJuiceCollect();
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
    careAppleAwardRef.current = 0;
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
    stopRewardCredits();
    setXpGainAmount(null);
    setLevelUpData(null);
    if (!opts?.keepTutorialFieldChrome) {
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
      const incomingRoots = normalizeEconomyV3RootsSnapshot(data.game.v3Roots);
      const energyFresh = energySnapshotIsCurrent(
        stateRef.current,
        incomingRoots,
      );
      const nextExcess =
        keepLocalExcess || !energyFresh
          ? stateRef.current.game.v2Excess
          : normalizeV2Excess(data.game.v2Excess);
      const recoveredPending = resolveMetelkaPendingAfterSnapshot({
        local: stateRef.current.game.metelkaPendingReward,
        server: data.game.metelkaPendingReward,
        adoptSnapshot: !keepLocalExcess && energyFresh,
        claimBusy: metelkaClaimBusyRef.current,
        claimedToken: metelkaClaimedTokenRef.current,
      });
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
            metelkaPendingReward: recoveredPending,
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
          metelkaPendingReward: recoveredPending,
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
      if (!data.exists || !data.game) return;
      const serverGame = data.game;
      // Debug reset/add won the race: keep local excess, still refresh v3 roots.
      const keepLocalExcess =
        excessSeqAtStart !== readEconomyV2ExcessDebugMutationSeq();
      const localNow = stateRef.current;
      let rootsForApply = normalizeEconomyV3RootsSnapshot(serverGame.v3Roots);
      if (!tutorialDoneRef.current && localNow.game.v3Roots && rootsForApply) {
        rootsForApply = mergeTutorialRootsPreserveFill(
          localNow.game.v3Roots,
          rootsForApply,
        );
      }
      if (
        rootsForApply &&
        (serverGame.tutorialDone !== false || tutorialDone) &&
        shouldClearStaleV3CareUiAfterTutorial(rootsForApply)
      ) {
        rootsForApply = clearV3CareUiAfterTutorial(rootsForApply);
      }
      const energyFresh = energySnapshotIsCurrent(localNow, rootsForApply);
      const nextExcess =
        keepLocalExcess || !energyFresh
          ? localNow.game.v2Excess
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
        const adoptExcess = !keepLocalExcess && energyFresh;
        const adoptedPending = resolveMetelkaPendingAfterSnapshot({
          local: local.game.metelkaPendingReward,
          server: serverGame.metelkaPendingReward,
          adoptSnapshot: adoptExcess,
          claimBusy: metelkaClaimBusyRef.current,
          claimedToken: metelkaClaimedTokenRef.current,
        });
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
        const pendingMetelkaXp = Math.floor(
          Number(adoptedPending?.xpAmount) || 0,
        );
        const holdUnclaimedMetelkaXp =
          isMetelkaPendingClaimable(adoptedPending) && pendingMetelkaXp > 0;
        const syncedPlayerXp = holdUnclaimedMetelkaXp
          ? Math.max(serverGame.playerXP ?? 0, Number(local.game.playerXP) || 0)
          : (serverGame.playerXP ?? 0);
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
            playerXP: syncedPlayerXp,
            playerLevel: calcLevel(syncedPlayerXp),
            v2Care: emptyV2CareState(),
            v2Roots: emptyV2RootsState(),
            v2EnergySeconds: 0,
            v2EnergyAnchorAt: null,
            v2Excess: nextExcess,
            metelkaPendingReward: adoptedPending,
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
        const synced = applyEconomyV3FromServerGame(next, {
          ...serverGame,
          v3Roots: rootsForApply,
        });
        if (syncedPlayerXp === (Number(local.game.playerXP) || 0)) {
          prevLevelRef.current = Math.max(
            prevLevelRef.current,
            calcLevel(syncedPlayerXp),
          );
        }
        const xpDelta = Math.max(
          0,
          (Number(serverGame.playerXP) || 0) - (Number(local.game.playerXP) || 0),
        );
        if (!tutorialDoneRef.current && xpDelta > 0) {
          setTutorialShowLevelBadge(true);
          setXpGainAmount(xpDelta);
          setXpFlashAmount(xpDelta);
          setShowXpPopup(true);
          window.setTimeout(() => {
            setShowXpPopup(false);
            setXpFlashAmount(null);
          }, 1400);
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
          metelkaPendingReward: resolveMetelkaPendingAfterSnapshot({
            local: stateRef.current.game.metelkaPendingReward,
            server: serverGame.metelkaPendingReward,
            adoptSnapshot: !keepLocalExcess && energyFresh,
            claimBusy: metelkaClaimBusyRef.current,
            claimedToken: metelkaClaimedTokenRef.current,
          }),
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
    excessCancelHoldRef.current = false;
    const tutorialYardPlay =
      !tutorialDone &&
      tutorialStep === "plant-sprout" &&
      warehouseTourPhase === "done" &&
      dvorishcheBuildStep &&
      dvorishcheSpeechIndex === V3_TUTORIAL_YARD_ACTION_INDEX;
    if (!tutorialDone && !tutorialYardPlay) return;
    if (actionLoading) return;
    if (
      Math.max(
        metelkaReserveSecondsRef.current,
        metelkaDisplaySecondsRef.current,
      ) < 5
    ) {
      return;
    }
    const excess = stateRef.current.game.v2Excess;
    const v3Roots = stateRef.current.game.v3Roots;
    if (tutorialYardPlay) {
      if (excess?.session?.active) return;
      setActionLoading(true);
      try {
        const res = await api.startTutorialDvorishcheMetelka();
        commitState(
          applyEconomyV2ExcessDebugToState(stateRef.current, {
            v2Excess: normalizeV2Excess(res.excess),
          }),
        );
        spendTutorialYardAttempt();
        setSkyHudClosed(true);
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("[tutorial] yard cleaning failed to start", err);
        }
      } finally {
        setActionLoading(false);
      }
      return;
    }
    if (!shouldShowMetelkaCard(excess, v3Roots)) return;
    if (excess?.session?.active) return;
    setActionLoading(true);
    try {
      const res = await api.startEconomyV2ExcessSession();
      commitState(
        applyEconomyV2ExcessDebugToState(stateRef.current, {
          v2Excess: normalizeV2Excess(res.excess),
        }),
      );
      clearSpentMetelkaCollectedSeconds();
      setSkyHudClosed(true);
    } catch (err: any) {
      const code = err?.code != null ? String(err.code) : "";
      if (
        code === "excess_not_available" ||
        code === "excess_session_already_active"
      ) {
        try {
          const data = await api.getState();
          if (data.game?.v2Excess || data.game?.v3Roots) {
            const incomingRoots = normalizeEconomyV3RootsSnapshot(
              data.game.v3Roots,
            );
            const energyFresh = energySnapshotIsCurrent(
              stateRef.current,
              incomingRoots,
            );
            const next =
              energyFresh && data.game.v2Excess
                ? applyEconomyV2ExcessDebugToState(stateRef.current, {
                    v2Excess: normalizeV2Excess(data.game.v2Excess),
                  })
                : stateRef.current;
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
  async function handleFillFactory() {
    if (
      factoryFillLockRef.current ||
      factoryFillBusy ||
      factoryChargeAnimating ||
      v3CareBusy ||
      actionLoading
    ) {
      return;
    }
    factoryFillLockRef.current = true;
    setFactoryFillBusy(true);
    setCareSyncError(null);
    try {
      const filled = await api.fillFactory();
      commitState(
        applyWarehouseToState(
          applyFactoryToState(stateRef.current, filled.factory),
          filled.warehouse,
        ),
      );
      setFactoryChargeAnimating(true);
      setFactoryChargeReveal((n) => n + 1);
      window.setTimeout(() => {
        factoryFillLockRef.current = false;
        setFactoryChargeAnimating(false);
      }, FACTORY_CHARGE_REVEAL_MS);
    } catch (err) {
      factoryFillLockRef.current = false;
      setCareSyncError(formatFactoryError(err));
    } finally {
      setFactoryFillBusy(false);
    }
  }

  async function handleStartV3CareActivity(activity: EconomyV3RootKind) {
    const stage7Fertilizer =
      activity === "fertilizer" &&
      !tutorialDone &&
      tutorialStep === "plant-sprout" &&
      warehouseTourPhase === "redistribute";
    // «Создать» on the rocket replica only closes the warehouse and shows Max.
    if (
      stage7Fertilizer &&
      redistributeSpeechIndex === V3_TUTORIAL_ROCKET_SPEECH_INDEX
    ) {
      setRedistributeSpeechIndex(V3_TUTORIAL_GEAR_BRIEF_INDEX);
      setSuppressCareSky(true);
      setWarehouseStockOpen(false);
      clearWarehouseCapacityGain();
      setFieldMode("care");
      setSkyHudClosed(true);
      return;
    }
    // A brief that is already selected still waits for its own arrow.
    // «Создать» only collapses the warehouse so Max can explain the game.
    if (
      stage7Fertilizer &&
      redistributeSpeechIndex === V3_TUTORIAL_GEAR_BRIEF_INDEX &&
      viewMode === "warehouse" &&
      !suppressCareSky
    ) {
      setSuppressCareSky(true);
      setWarehouseStockOpen(false);
      clearWarehouseCapacityGain();
      setFieldMode("care");
      setSkyHudClosed(true);
      return;
    }
    const tutorialWarehouseFertilizer =
      stage7Fertilizer &&
      redistributeSpeechIndex === V3_TUTORIAL_GEAR_BRIEF_INDEX &&
      stateRef.current.game.tutorialWarehouseLessonAt == null;
    const tutorialAppleSun =
      activity === "sun" &&
      !tutorialDone &&
      tutorialStep === "plant-sprout" &&
      warehouseTourPhase === "done" &&
      tutorialTreeBuilt &&
      appleSpeechIndex === 2;
    const tutorialFactoryWater =
      activity === "water" &&
      !tutorialDone &&
      tutorialStep === "plant-sprout" &&
      warehouseTourPhase === "done" &&
      factoryBuildStep &&
      factorySpeechIndex === 2;
    if (
      !tutorialDone &&
      !tutorialWarehouseFertilizer &&
      !tutorialAppleSun &&
      !tutorialFactoryWater
    ) {
      return;
    }
    if (v3CareBusy || actionLoading || activeMinigame) return;
    const snap = stateRef.current.game.v3Roots;
    const excessSnap = stateRef.current.game.v2Excess;
    if (!snap || snap.enabled !== true) return;
    if (tutorialWarehouseFertilizer && isV3CareSessionBlocking(snap)) {
      const session = snap.careSession;
      if (session?.activity === "fertilizer") {
        setActiveMinigame("fertilizer");
        setWarehouseTourPhase("done");
        return;
      }
    }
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
        factoryLoadedApples: parseFactoryPublic(
          stateRef.current.game.factory,
        ).loadedApples,
        factoryStage: parseFactoryPublic(stateRef.current.game.factory).stage,
      })
    ) {
      return;
    }
    let presetSeconds = resolveV3CareStartPresetSeconds(activity, snap);
    if (presetSeconds == null) return;
    if (activity === "water" && tutorialDone) {
      const factorySnap = parseFactoryPublic(stateRef.current.game.factory);
      presetSeconds = Math.min(
        presetSeconds,
        factoryCoveredSeconds(factorySnap.loadedApples, factorySnap.stage),
      );
      if (presetSeconds < 5) return;
    }

    // Warehouse / apple / factory card leaves as soon as the activity starts.
    // A failed start puts the same card back.
    const closeObjectWindow =
      (tutorialDone || tutorialAppleSun || tutorialFactoryWater) &&
      !skyHudClosed &&
      (viewMode === "warehouse" ||
        viewMode === "factory" ||
        viewMode === "care");
    if (closeObjectWindow) setSkyHudClosed(true);
    // Produce must not reveal Max while the drop game is still starting.
    if (tutorialFactoryWater) revealSkyHud();

    if (tutorialWarehouseFertilizer) setTutorialGearLaunching(true);
    setV3CareBusy(true);
    setCareSyncError(null);
    setV3PendingFinish(null);
    setV3PendingAck(null);
    try {
      const started = await api.startV3CareActivity(activity, presetSeconds);
      commitState(
        applyFactoryToState(
          applyEconomyV3RootsToState(stateRef.current, started.v3Roots),
          started.factory,
        ),
      );
      const serverPreset =
        started.v3Roots?.careSession?.presetSeconds ??
        started.presetSeconds ??
        presetSeconds;
      setActiveMinigame(activity);
      if (tutorialFactoryWater) setSkyHudClosed(true);
      if (tutorialWarehouseFertilizer) {
        setTutorialGearLaunching(false);
        setWarehouseTourPhase("done");
      }
      // Duration comes from server session after apply (minigame reads careSession).
      void serverPreset;
    } catch (err) {
      const friendly = formatV3CareError(err);
      setCareSyncError(friendly);
      if (tutorialWarehouseFertilizer) setTutorialGearLaunching(false);
      if (closeObjectWindow) revealSkyHud();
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
    opts?: { skipResultFill?: boolean; fixedTutorialReward?: boolean },
  ): Promise<boolean> {
    const itemCount =
      typeof count === "number" && Number.isFinite(count) && count >= 0
        ? Math.round(count)
        : 0;
    const appleProgressBeforeFinish = stateRef.current.game.appleProgress ?? 0;
    setV3CareBusy(true);
    try {
      const finished = await api.finishV3CareActivity(
        activity,
        skill,
        itemCount,
        opts?.fixedTutorialReward === true,
      );
      const cur = stateRef.current;
      const finishFreshness = productionFinishFreshness(
        economyV3StateRevision(cur.game.v3Roots),
        economyV3StateRevision(finished.v3Roots),
      );
      if (finishFreshness === "stale") {
        return true;
      }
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
      const prevJuiceProgress = parseFactoryPublic(cur.game.factory).juiceProgress;
      if (finished.tutorialWarehouseLessonAt) {
        next = {
          ...next,
          game: {
            ...next.game,
            tutorialWarehouseLessonAt: finished.tutorialWarehouseLessonAt,
          },
        };
      }
      if (finished.warehouse) {
        next = applyWarehouseToState(next, finished.warehouse);
        if (activity === "fertilizer") {
          const gearsStored = Math.max(
            0,
            Math.floor(Number(finished.gearsAwarded) || 0),
          );
          warehouseGearStoredRef.current = gearsStored;
          const gearMoved =
            gearsStored > 0 || Number(finished.gearProgressAwarded) > 0;
          gearProgressHoldRef.current = gearMoved;
          if (finishFreshness === "new") {
            gearProgressGainShownRef.current = false;
          }
          const gearDecision = resolveOpenProductionProgress({
            before: prevGearProgress,
            after: finished.warehouse.gearProgress,
            stored: gearsStored,
            discarded: 0,
            gainAlreadyShown: gearProgressGainShownRef.current,
          });
          if (gearDecision.publishRemainder != null) {
            gearProgressHoldRef.current = false;
            setDisplayedGearProgress(
              displayGearProgressPercent(gearDecision.publishRemainder),
            );
          }
          if (gearDecision.showGainNow) {
            armGearProgressGain(gearDecision.gainFraction);
          }
        }
      }
      if (finished.factory) {
        next = applyFactoryToState(next, finished.factory);
      }
      if (
        activity === "sun" &&
        tutorialDoneRef.current &&
        finished.alreadyCompleted !== true &&
        finished.applesAwarded != null
      ) {
        const nextAppleProgress = Math.max(
          0,
          Number(finished.appleProgress) || 0,
        );
        const storedApples = Math.max(
          0,
          Math.floor(Number(finished.applesAwarded) || 0),
        );
        const discardedApples = Math.max(
          0,
          Math.floor(Number(finished.applesDiscarded) || 0),
        );
        const appleSprites = resolveCareAppleSpriteCount({
          wholeApples: storedApples,
          progressBefore: appleProgressBeforeFinish,
          progressAfter: nextAppleProgress,
        });
        appleStoreLinesRef.current = describeStoredResourceReward({
          stored: storedApples,
          discarded: discardedApples,
          kind: "apple",
        }).lines;
        sunPayoutRef.current = {
          xp: Math.max(0, Math.floor(Number(finished.xp) || 0)),
          base: Math.max(0, Number(finished.income?.base) || 0),
          bonus: Math.max(0, Number(finished.income?.bonus) || 0),
          playerXp: Math.max(0, Math.floor(Number(finished.playerXp) || 0)),
          playerLevel: Math.max(1, Math.floor(Number(finished.playerLevel) || 1)),
          sprites: appleSprites,
          storedApples,
          discardedApples,
          mm: Math.max(0, Math.floor(Number(finished.treeGrowthAwarded) || 0)),
          remainder: Math.max(0, Number(finished.treeGrowthRemainder) || 0),
          progressAwardPercent: appleFractionalAwardPoints({
            progressBefore: appleProgressBeforeFinish,
            progressAfter: nextAppleProgress,
            wholeApples: storedApples,
          }),
          progressGainFraction: recoverProductionProgressFraction({
            before: appleProgressBeforeFinish,
            after: nextAppleProgress,
            whole: storedApples + discardedApples,
          }),
        };
        deferTreeGrowthUntilSpectacleRef.current = true;
        next = {
          ...next,
          game: {
            ...next.game,
            appleProgress: nextAppleProgress,
            totalApples:
              finished.warehouse?.apples ?? next.game.totalApples,
          },
        };
        persistAppleProgress(nextAppleProgress);
        appleProgressHoldRef.current =
          nextAppleProgress > 0
            ? { value: nextAppleProgress, untilMs: Date.now() + 15_000 }
            : null;
        if (finishFreshness === "new") {
          appleProgressGainShownRef.current = false;
        }
        const appleDecision = resolveOpenProductionProgress({
          before: appleProgressBeforeFinish,
          after: nextAppleProgress,
          stored: storedApples,
          discarded: discardedApples,
          gainAlreadyShown: appleProgressGainShownRef.current,
        });
        appleProgressGainFractionRef.current = appleDecision.gainFraction;
        if (appleSprites > 0 && appleDecision.publishRemainder == null) {
          appleProgressUiHoldRef.current = true;
        } else {
          appleProgressUiHoldRef.current = false;
          setAppleProgress(
            displayAppleProgressPercent(
              appleDecision.publishRemainder ?? nextAppleProgress,
            ),
          );
        }
        if (appleDecision.showGainNow) {
          showAppleProgressGainOnce(2200);
        }
      }
      if (finished.alreadyCompleted === true) {
        appleStoreLinesRef.current = [];
        juiceStoreLinesRef.current = [];
      }
      const juiceWhole =
        activity === "water" && finished.alreadyCompleted !== true
          ? Math.max(0, Math.floor(Number(finished.juiceAwarded) || 0))
          : 0;
      const juiceLost =
        activity === "water" && finished.alreadyCompleted !== true
          ? Math.max(0, Math.floor(Number(finished.juiceDiscarded) || 0))
          : 0;
      juiceStoreLinesRef.current = describeStoredResourceReward({
        stored: juiceWhole,
        discarded: juiceLost,
        kind: "juice",
      }).lines;
      const juiceCredit = juiceWhole;
      if (activity === "water") {
        juiceProgressAwardRef.current = Math.max(
          0,
          Number(finished.juiceProgressAwarded) || 0,
        );
        if (finishFreshness === "new") {
          juiceProgressGainShownRef.current = false;
        }
        const juiceDecision = resolveOpenProductionProgress({
          before: prevJuiceProgress,
          after: finished.factory
            ? Number(finished.factory.juiceProgress) || 0
            : prevJuiceProgress,
          stored: juiceWhole,
          discarded: juiceLost,
          gainAlreadyShown: juiceProgressGainShownRef.current,
        });
        if (juiceDecision.publishRemainder != null) {
          setDisplayedJuiceProgress(
            displayJuiceProgressPercent(juiceDecision.publishRemainder),
          );
        }
        if (juiceDecision.showGainNow) {
          armJuiceProgressGain(juiceDecision.gainFraction);
        }
      }
      if (
        activity === "water" &&
        (juiceWhole > 0 ||
          juiceLost > 0 ||
          (Number(finished.juiceProgressAwarded) || 0) > 0)
      ) {
        juiceProgressHoldRef.current = true;
      }
      commitState(next);
      setV3PendingFinish(null);
      const tutorialAppleSunFinish =
        activity === "sun" &&
        !tutorialDoneRef.current &&
        tutorialStep === "plant-sprout" &&
        warehouseTourPhase === "done" &&
        appleSpeechIndex === 2;
      if (
        activity === "water" ||
        activity === "fertilizer" ||
        tutorialAppleSunFinish
      ) {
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
          juiceAward: juiceCredit,
        };
      } else {
        productionPayoutRef.current = null;
      }
      const pct = activityResultFillPercent(scoreForFill);
      lastCompletedActivityRef.current = activity;
      if (!opts?.skipResultFill) {
        if (activity === "water") setWaterResultPct(pct);
        if (activity === "sun") setLightResultPct(pct);
        if (activity === "fertilizer") setFertilizerResultPct(pct);
        setDisplayFillHeights((d) => ({ ...d, [activity]: 0 }));
        fillRevealCancelRef.current?.();
        fillRevealCancelRef.current = scheduleFillHeightReveal(() => {
          setDisplayFillHeights((d) => ({ ...d, [activity]: pct }));
          fillRevealCancelRef.current = null;
        });
      }
      setV3PendingAck(activity);
      // Live play shows the server snapshot and acknowledges when that
      // window closes. Tutorial still auto-acks so the lesson can continue.
      if (tutorialDoneRef.current) {
        const saved = finished.v3Roots?.careSession?.result ?? null;
        if (finished.alreadyCompleted === true && !saved) {
          appleStoreLinesRef.current = [];
          juiceStoreLinesRef.current = [];
          productionPayoutRef.current = null;
          sunPayoutRef.current = null;
        } else if (
          saved &&
          saved.activity === activity &&
          !careRewardPresentedRef.current
        ) {
          fillRewardRefsFromCareResult(saved, appleProgressBeforeFinish);
          const session = finished.v3Roots.careSession;
          v3RecoveredSessionRef.current = `await-acknowledge:${session.activity}:${session.startedAt ?? ""}:${session.status}:${session.finishedAt ?? ""}`;
          presentStoredCareReward(activity);
        }
      } else if (shouldAutoAckV3CareActivity(activity, tutorialDoneRef.current)) {
        window.setTimeout(() => {
          void acknowledgeV3CareActivityOnce(activity);
        }, 1000);
      } else if (
        tutorialDoneRef.current &&
        (activity === "water" || activity === "fertilizer")
      ) {
        window.setTimeout(() => {
          void acknowledgeV3CareActivityOnce(activity);
        }, 700);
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

  function fillRewardRefsFromCareResult(
    result: EconomyV3CareActivityResult,
    appleProgressBefore?: number,
  ) {
    careResultRef.current = result;
    const playerXp = Math.max(0, Math.floor(result.playerXp));
    const playerLevel = Math.max(1, Math.floor(result.playerLevel));
    if (result.activity === "sun") {
      const stored = result.stored.apples;
      const discarded = result.discarded.apples;
      appleStoreLinesRef.current = describeStoredResourceReward({
        stored,
        discarded,
        kind: "apple",
      }).lines;
      juiceStoreLinesRef.current = [];
      const sprites = sunCareSpriteCount({
        storedApples: stored,
        progressAfter: result.progress.apple,
        progressBefore: appleProgressBefore,
        skill: result.skill,
      });
      sunPayoutRef.current = {
        xp: result.xp,
        base: result.income.base,
        bonus: result.income.bonus,
        playerXp,
        playerLevel,
        sprites,
        storedApples: stored,
        discardedApples: discarded,
        mm: result.treeGrowthAwarded,
        remainder: result.treeGrowthRemainder,
        progressAwardPercent: appleFractionalAwardPoints({
          progressBefore: appleProgressBefore,
          progressAfter: result.progress.apple,
          wholeApples: stored,
        }),
        progressGainFraction: recoverProductionProgressFraction({
          before: appleProgressBefore,
          after: result.progress.apple,
          whole: stored + discarded,
        }),
      };
      productionPayoutRef.current = null;
      return;
    }
    sunPayoutRef.current = null;
    if (result.activity === "water") {
      juiceStoreLinesRef.current = describeStoredResourceReward({
        stored: result.stored.juice,
        discarded: result.discarded.juice,
        kind: "juice",
      }).lines;
      juiceProgressAwardRef.current = Math.max(0, Number(result.progress.juice) || 0);
      if (result.progress.juice > 0) juiceProgressHoldRef.current = true;
      productionPayoutRef.current = {
        xp: result.xp,
        base: result.income.base,
        bonus: result.income.bonus,
        playerXp,
        playerLevel,
        gearAward: 0,
        juiceAward: result.stored.juice,
      };
      return;
    }
    juiceStoreLinesRef.current = [];
    warehouseGearStoredRef.current = Math.max(
      0,
      Math.floor(Number(result.stored.gears) || 0),
    );
    productionPayoutRef.current = {
      xp: result.xp,
      base: result.income.base,
      bonus: result.income.bonus,
      playerXp,
      playerLevel,
      gearAward: result.progress.gear > 0 ? result.progress.gear : result.stored.gears,
      juiceAward: 0,
    };
  }

  function presentStoredCareReward(activity: EconomyV3RootKind): boolean {
    const result = careResultRef.current;
    if (!tutorialDoneRef.current) return false;
    if (!result || result.activity !== activity) return false;
    if (!careActivityResultHasVisibleReward(result)) return false;
    if (activity === "sun") {
      if (!sunPayoutRef.current) return false;
    } else if (!productionPayoutRef.current) {
      return false;
    }
    careRewardPresentedRef.current = true;
    lastCompletedActivityRef.current = activity;
    if (activity === "sun") {
      beginSunActivityRewards();
    } else {
      handleGoToProductionRewards();
    }
    careRewardAckRef.current = activity;
    careRewardSawUiRef.current = false;
    return true;
  }

  function finishCareRewardView() {
    const activity = careRewardAckRef.current;
    if (!activity || !tutorialDoneRef.current) return;
    if (
      showApplesRef.current &&
      collectedAppleIndicesRef.current.length < appleCountRef.current
    ) {
      return;
    }
    if (showFactoryJuiceTokenRef.current || showWarehouseGearTokenRef.current) {
      return;
    }
    careRewardAckRef.current = null;
    careRewardSawUiRef.current = false;
    void acknowledgeV3CareActivityOnce(activity);
  }

  function beginSunActivityRewards() {
    const payout = sunPayoutRef.current;
    if (!payout || !tutorialDone) return;
    sunPayoutRef.current = null;
    appleFractionalAwardPercentRef.current =
      payout.storedApples > 0 ? 0 : payout.progressAwardPercent;
    appleProgressGainFractionRef.current = Math.max(
      0,
      Number(payout.progressGainFraction) || 0,
    );
    const cur = stateRef.current;
    const currentMm = Math.max(0, Math.floor(Number(cur.game.treeGrowthMM) || 0));
    const mmDelta = payout.mm;
    pendingCareGrowthRef.current = {
      fromMm: currentMm,
      delta: mmDelta,
      toMm: currentMm + mmDelta,
      remainder: payout.remainder,
    };
    pendingXpRef.current = {
      xpGained: payout.xp,
      playerXpAbsolute: payout.playerXp,
      newLevel: calcLevel(payout.playerXp),
      levelUp: calcLevel(payout.playerXp) > calcLevel(cur.game.playerXP ?? 0),
      newMM: currentMm + mmDelta,
      newRemainder: payout.remainder,
    };
    const scores = {
      water: 0,
      sun: 0,
      fert: 0,
      xp: payout.xp,
      base: payout.base,
      bonus: payout.bonus,
      mm: mmDelta,
      apples: payout.storedApples,
      visualApples: payout.sprites,
    };
    if (payout.storedApples === 0 && payout.discardedApples > 0) {
      showAppleCredit(0, 2200);
      showAppleProgressGainOnce(2200);
    }
    setSessionScores(scores);
    handleGoToRewards(scores);
  }

  async function acknowledgeV3CareActivityOnce(activity: EconomyV3RootKind) {
    if (v3AckInFlightRef.current) return;
    const session = stateRef.current.game.v3Roots?.careSession;
    if (session?.status !== "completed" || session.activity !== activity) {
      // Already acknowledged (session cleared) or mismatched.
      if (session?.status == null || session?.activity == null) {
        setV3PendingAck(null);
        careResultRef.current = null;
        careRewardPresentedRef.current = false;
        careRewardAckRef.current = null;
      }
      // Let the recovery effect re-arm after a wiped/stale local snapshot.
      v3RecoveredSessionRef.current = null;
      return;
    }
    v3AckInFlightRef.current = true;
    setV3CareBusy(true);
    const presented = careRewardPresentedRef.current;
    let playSunRewards = false;
    try {
      const ack = await api.acknowledgeV3CareActivity(activity);
      const before = stateRef.current;
      const next = applyEconomyV3RootsToState(before, ack.v3Roots);
      const applied = next !== before;
      if (applied) commitState(next);
      const liveSession = (applied ? next : stateRef.current).game.v3Roots
        ?.careSession;
      const stillThisCompleted =
        liveSession?.status === "completed" && liveSession.activity === activity;
      // Clear the local lock only once a confirmed snapshot shows this
      // session is gone. A newer snapshot that already freed it counts.
      if (stillThisCompleted) {
        setV3PendingAck(activity);
        return;
      }
      setV3PendingAck(null);
      careResultRef.current = null;
      careRewardPresentedRef.current = false;
      careRewardAckRef.current = null;
      careRewardSawUiRef.current = false;
      // The live window already played the snapshot. Tutorial still starts
      // its own reward before this call and does not reach this branch.
      if (
        applied &&
        !presented &&
        tutorialDone &&
        (activity === "water" || activity === "fertilizer")
      ) {
        handleGoToProductionRewards();
      }
      if (
        applied &&
        !presented &&
        activity === "sun" &&
        tutorialDone &&
        sunPayoutRef.current
      ) {
        playSunRewards = true;
      }
    } catch (err) {
      const friendly = formatV3CareError(err);
      setCareSyncError(friendly);
      // Keep pending ack and the local snapshot until a later attempt succeeds.
      setV3PendingAck(activity);
      const saved = careResultRef.current;
      if (saved && saved.activity === activity && tutorialDoneRef.current) {
        fillRewardRefsFromCareResult(saved);
        presentStoredCareReward(activity);
      }
    } finally {
      v3AckInFlightRef.current = false;
      setV3CareBusy(false);
    }
    if (playSunRewards) {
      beginSunActivityRewards();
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
    hydrateCareResultFillsFromV3Cycle(stateRef.current.game.v3Roots);
    dispatchCarePhase({ type: "all_done" });
  }

  /** F5 / recovery only — server already ready/finished; skip converge. */
  function enterV3CareShovelUi() {
    skipCareFillAnimationRef.current = true;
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
        return true;
      }
      setSessionScores(null);
      setWaterResultPct(null);
      setLightResultPct(null);
      setFertilizerResultPct(null);
      setDisplayFillHeights(zeroDisplayFills());
      exitPostCareUiForNextCycle();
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
      const cycleKey = careCycleRewardQueueKey(
        claimed.v3Roots?.careCycle ?? snap?.careCycle,
      );
      const enqueueReward = shouldEnqueueCareCycleReward({
        claimed: claimed.claimed === true,
        alreadyClaimed: claimed.alreadyClaimed === true,
        cycleKey,
        seenCycleKeys: presentedCareCycleRewardKeysRef.current,
      });
      if (!enqueueReward) {
        // Stored xp / growth / apples describe the old payment. Sync the
        // cycle journal only — do not replay them onto the player or the queue.
        const normalized =
          normalizeEconomyV3RootsSnapshot(claimed.v3Roots) ?? claimed.v3Roots;
        commitState(applyEconomyV3RootsToState(stateRef.current, normalized));
        await acknowledgeV3CareCycleOnce({ skipUiExit: true });
        setCareSyncError(null);
        return "ok";
      }
      if (cycleKey) presentedCareCycleRewardKeysRef.current.add(cycleKey);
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
        { ...claimed, apples: Math.max(0, Math.floor(Number(claimed.apples) || 0)) },
        cycleForMm,
        currentMm,
      );
      const scoresForQueue = { ...scores, mm: mmDelta };
      setSessionScores(scoresForQueue);
      const prevFromXp = calcLevel(cur.game.playerXP ?? 0);
      const nextFromXp = calcLevel(
        claimed.playerXp != null ? claimed.playerXp : (cur.game.playerXP ?? 0),
      );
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
      if (tutorialDone) {
        prevLevelRef.current = Math.max(prevLevelRef.current, nextFromXp);
      }
      commitState(
        applyEconomyV3RootsToState(
          {
            ...cur,
            game: {
              ...cur.game,
              playerXP: claimed.playerXp,
              playerLevel: nextFromXp,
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
        // Tutorial claim must not replay the live reward queue.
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
        return "ok"; // claim applied even if ack failed (retry via shovel ack path)
      }

      // Feed the legacy reward queue (same as v1/v2 shovel → handleGoToRewards).
      // newMM is the server absolute after Growth_mm award (not 1₽→1мм).
      pendingXpRef.current = {
        xpGained: scoresForQueue.xp,
        playerXpAbsolute: claimed.playerXp,
        newLevel: nextFromXp,
        levelUp: nextFromXp > prevFromXp,
        newMM: growthMM,
        newRemainder: growthRem,
      };

      // Clear cycle journal first (keep care_button chrome for the animation queue).
      // Do not gate rewards on ack — a failed ack previously skipped the whole
      // XP → growth → apples → income-coin spectacle.
      await acknowledgeV3CareCycleOnce({ skipUiExit: true });

      // Existing project sequence: XP → mm → apples → income coin.
      // Runs after ack settles so pending income stays intact for the capital coin.
      handleGoToRewards({ ...scoresForQueue, visualApples: appleSprites });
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
    if (
      isTutorialSettledCareCycle(
        snapNow?.careCycle?.startedAt,
        tutorialSettledCycleRef.current,
      )
    ) {
      return;
    }
    const liveTutorial =
      !tutorialDone &&
      useV3 &&
      (showCareButton ||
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
        if (metelkaResultOpen) return;
        confirmMetelkaShovel();
        return;
      }
      void handleV3CareShovelClick();
      return;
    }
    handleGoToRewards();
  };

  // Roots refresh every few seconds while energy accrues. The key ignores
  // that snapshot, so the 60s «Уход» wait is not pushed back.
  const careShovelAutoKey = resolveCareShovelAutoPressKey({
    showLegacyShovel: showCareShovelUi,
    useV3,
    tutorialDone,
    v3Roots: game.v3Roots,
    metelkaShovel: metelkaAsShovel,
    tutorialSettledCycleStartedAt,
  });

  // Same 60s auto-press pattern as apple/coin collect: if «Уход» stays up, press it.
  useEffect(() => {
    if (!careShovelAutoKey || careClicked || merging || careDiverging) {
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
  }, [careShovelAutoKey, careClicked, merging, careDiverging]);

  // Leftover sessions that already reached «Уход» before sun paid on finish.
  // A new sun clears the cycle, so this does not run for the current path.
  useEffect(() => {
    if (!tutorialDone || suppressCareSky || skyHudClosed || viewMode !== "care") {
      return;
    }
    if (
      isTutorialSettledCareCycle(
        game.v3Roots?.careCycle?.startedAt,
        tutorialSettledCycleStartedAt,
      )
    ) {
      return;
    }
    if (careClicked || merging || careDiverging) return;
    if (resolveV3CareShovelAction(game.v3Roots) === "none") return;
    void handleV3CareShovelClick();
  }, [
    tutorialDone,
    suppressCareSky,
    skyHudClosed,
    viewMode,
    careClicked,
    merging,
    careDiverging,
    game.v3Roots,
    tutorialSettledCycleStartedAt,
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

  /** Care reward beat after the activity. The tree stays still. */
  function playSunRewardAnim() {
    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    animTimerRef.current = null;
    setActiveAnim(null);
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
    const releaseHold = appleProgressUiHoldRef.current;
    appleProgressUiHoldRef.current = false;
    const nextPct = displayAppleProgressPercent(
      stateRef.current.game.appleProgress,
    );
    setAppleProgressAnimate(true);
    requestAnimationFrame(() => {
      if (releaseHold) setAppleProgress(nextPct);
      setAppleProgressPulse(true);
      window.setTimeout(() => {
        setAppleProgressPulse(false);
        setAppleProgressAnimate(false);
      }, 1600);
    });
  }

  function showAppleProgressGain(ms: number) {
    const fraction = appleProgressGainFractionRef.current;
    const token = appleProgressGainTokenRef.current + 1;
    appleProgressGainTokenRef.current = token;
    if (!(fraction > 0)) {
      setAppleProgressGain(0);
      return;
    }
    setAppleProgressGain(fraction);
    window.setTimeout(() => {
      if (appleProgressGainTokenRef.current !== token) return;
      setAppleProgressGain(0);
    }, ms);
  }

  /** Partial and lost awards paint the label at finish. A later click or «Уход» must not start it again. */
  function showAppleProgressGainOnce(ms: number) {
    if (appleProgressGainShownRef.current) return;
    if (!(appleProgressGainFractionRef.current > 0)) return;
    appleProgressGainShownRef.current = true;
    showAppleProgressGain(ms);
  }

  function armGearProgressGain(fraction: number) {
    if (gearProgressGainShownRef.current) return;
    if (!(fraction > 0)) return;
    gearProgressGainShownRef.current = true;
    setGearProgressGain(fraction);
    if (warehouseGearGainTimerRef.current) {
      clearTimeout(warehouseGearGainTimerRef.current);
    }
    warehouseGearGainTimerRef.current = setTimeout(() => {
      warehouseGearGainTimerRef.current = null;
      setGearProgressGain(0);
    }, WAREHOUSE_GEAR_GAIN_MS);
  }

  function armJuiceProgressGain(fraction: number) {
    if (juiceProgressGainShownRef.current) return;
    if (!(fraction > 0)) return;
    juiceProgressGainShownRef.current = true;
    setJuiceProgressGain(fraction);
    const token = juiceProgressGainTokenRef.current + 1;
    juiceProgressGainTokenRef.current = token;
    window.setTimeout(() => {
      if (juiceProgressGainTokenRef.current !== token) return;
      setJuiceProgressGain(0);
    }, WAREHOUSE_GEAR_GAIN_MS);
  }

  function showAppleCredit(count: number, ms: number) {
    const lines =
      appleStoreLinesRef.current.length > 0
        ? appleStoreLinesRef.current
        : count > 0
          ? [`+${count}`]
          : [];
    if (lines.length === 0) return;
    appleStoreLinesRef.current = [];
    const generation = beginRewardCredit("apple");
    setAppleRewardLines(lines);
    setApplePopupCount(Math.max(count, 1));
    setShowApplePopup(true);
    if (appleCreditTimerRef.current) {
      clearTimeout(appleCreditTimerRef.current);
    }
    appleCreditTimerRef.current = setTimeout(() => {
      appleCreditTimerRef.current = null;
      if (rewardCreditPlaybackRef.current.generation !== generation) return;
      if (!retireRewardCredit(generation)) return;
      setShowApplePopup(false);
    }, ms);
  }

  function flashWarehouseGearAwardPopup(amount: number) {
    const gained = parseWarehouseGearAward(amount);
    const label = formatGearCollectCredit(
      warehouseGearStoredRef.current,
      gained,
    );
    if (!label) return;
    const generation = beginRewardCredit("gear");
    if (gained > 0 && !gearProgressGainShownRef.current) {
      gearProgressGainShownRef.current = true;
      setGearProgressGain(gained);
    }
    setWarehouseGearGainAnchor(measureWarehouseGearCreditAnchor());
    setWarehouseGearGainLabel(label);
    setWarehouseGearGainPopup(gained > 0 ? gained : 1);
    if (warehouseGearGainTimerRef.current) {
      clearTimeout(warehouseGearGainTimerRef.current);
    }
    warehouseGearGainTimerRef.current = setTimeout(() => {
      warehouseGearGainTimerRef.current = null;
      if (rewardCreditPlaybackRef.current.generation !== generation) return;
      if (!retireRewardCredit(generation)) return;
      setGearProgressGain(0);
      setWarehouseGearGainPopup(0);
      setWarehouseGearGainLabel("");
      setWarehouseGearGainAnchor(null);
      finishCareRewardView();
    }, WAREHOUSE_GEAR_GAIN_MS);
  }

  function fieldRewardKeyNow(): string | null {
    const session = stateRef.current.game.v3Roots?.careSession;
    return fieldRewardSessionKey(session?.activity, session?.finishedAt);
  }

  function noteCollectedFieldReward(token: {
    apple?: number;
    gear?: boolean;
    juice?: boolean;
  }) {
    const key = fieldRewardKeyNow();
    if (!key) return;
    saveFieldRewardCollected(
      rememberFieldRewardToken(loadFieldRewardCollected(), key, token),
    );
  }

  function handleWarehouseGearCollect() {
    if (warehouseGearCollectedRef.current) return;
    warehouseGearCollectedRef.current = true;
    noteCollectedFieldReward({ gear: true });
    setShowWarehouseGearToken(false);
    pulseRewardCollect("gold-coin");
    flashWarehouseGearAwardPopup(
      warehouseGearAwardRef.current || warehouseGearAward,
    );
    playWarehouseGearProgressAward();
  }

  function playFactoryJuiceProgressAward() {
    const nextPct = displayJuiceProgressPercent(
      parseFactoryPublic(stateRef.current.game.factory).juiceProgress,
    );
    juiceProgressHoldRef.current = false;
    requestAnimationFrame(() => {
      setDisplayedJuiceProgress(nextPct);
      setJuiceProgressPulse(true);
      window.setTimeout(() => setJuiceProgressPulse(false), 1600);
    });
  }

  function handleFactoryJuiceCollect() {
    if (factoryJuiceCollectedRef.current) return;
    factoryJuiceCollectedRef.current = true;
    noteCollectedFieldReward({ juice: true });
    setShowFactoryJuiceToken(false);
    const amount = factoryJuiceAwardRef.current;
    if (amount > 0 && !tutorialDoneRef.current) {
      const cur = stateRef.current;
      const stock = parseWarehousePublic(cur.game.warehouse);
      if (stock.juice < amount) {
        commitState(
          applyWarehouseToState(cur, {
            ...stock,
            juice: stock.juice + amount,
          }),
        );
      }
    }
    const storedLines =
      juiceStoreLinesRef.current.length > 0
        ? juiceStoreLinesRef.current
        : amount > 0
          ? describeStoredResourceReward({
              stored: amount,
              discarded: 0,
              kind: "juice",
            }).lines
          : [];
    juiceStoreLinesRef.current = [];
    const progressFraction = Math.max(
      0,
      Number(juiceProgressAwardRef.current) || 0,
    );
    if (storedLines.length > 0 || progressFraction > 0) {
      const generation = beginRewardCredit("juice");
      if (progressFraction > 0 && !juiceProgressGainShownRef.current) {
        juiceProgressGainShownRef.current = true;
        setJuiceProgressGain(progressFraction);
      }
      if (storedLines.length > 0) {
        setJuiceRewardLines(storedLines);
        setJuiceGainAnchor(measureFactoryJuiceCreditAnchor());
        setJuiceGainPopup(amount > 0 ? amount : progressFraction);
      }
      if (juiceCreditTimerRef.current) {
        clearTimeout(juiceCreditTimerRef.current);
      }
      juiceCreditTimerRef.current = window.setTimeout(() => {
        juiceCreditTimerRef.current = null;
        if (rewardCreditPlaybackRef.current.generation !== generation) return;
        if (!retireRewardCredit(generation)) return;
        setJuiceGainPopup(0);
        setJuiceRewardLines([]);
        setJuiceGainAnchor(null);
        setJuiceProgressGain(0);
        finishCareRewardView();
      }, WAREHOUSE_GEAR_GAIN_MS);
    }
    playFactoryJuiceProgressAward();
  }

  function renderAppleWindowRewardTokens() {
    if (rewardCoinHost !== "tree" || !showApples) return null;
    const hasCoin = rewardWaveHasIncomeCoinRef.current;
    return (
      <div
        className={`tree-apples-overlay tree-apples-overlay-active${rewardCollecting ? " tree-apples-overlay--collecting" : ""}`}
        data-apple-window-reward="true"
      >
        <AnimatePresence>
          {Array.from({ length: appleCount }, (_, i) => {
            if (collectedAppleIndices.includes(i)) return null;
            const isCoin = hasCoin && i === appleCount - 1;
            const radius = isCoin
              ? Math.round(CARE_REWARD_TOKEN_RADIUS * 1.15)
              : CARE_REWARD_TOKEN_RADIUS;
            const pos = warehouseRewardTokenOffset({
              kind: isCoin ? "coin" : "apple",
              paired: true,
              radius,
              appleIndex: 0,
              coinIndex: 0,
            });
            const capitalClear = isCoin ? 10 : -10;
            return (
              <motion.div
                key={`apple-window-reward-${i}`}
                role="button"
                tabIndex={0}
                aria-label={isCoin ? "Собрать монетку дохода" : "Собрать яблоко"}
                className={`tree-apple tree-apple-pending warehouse-reward-drop${isCoin ? " tree-apple-coin" : ""}`}
                whileTap={{ scale: 1.12 }}
                onClick={() => handleAppleClick(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleAppleClick(i);
                  }
                }}
                initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.2,
                  y: -56,
                  transition: { duration: 0.42, ease: "easeIn" },
                }}
                transition={{
                  duration: WAREHOUSE_REWARD_DROP_S,
                  ease: [0.22, 0.8, 0.36, 1],
                }}
                style={{
                  width: radius * 2,
                  height: radius * 2,
                  left: pos.left + capitalClear,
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
    );
  }

  function renderWarehouseRewardTokens() {
    if (
      rewardCoinHost !== "warehouse" ||
      (!showApples && !showWarehouseGearToken)
    ) {
      return null;
    }
    return (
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
                          className="tree-apple tree-apple-pending tree-apple-gear warehouse-reward-drop"
                          data-warehouse-reward-gear="true"
                          whileTap={{ scale: 1.12 }}
                          onClick={handleWarehouseGearCollect}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleWarehouseGearCollect();
                            }
                          }}
                          initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{
                            opacity: 0,
                            scale: 0.2,
                            y: -56,
                            transition: { duration: 0.42, ease: "easeIn" },
                          }}
                          transition={{
                            duration: WAREHOUSE_REWARD_DROP_S,
                            ease: [0.22, 0.8, 0.36, 1],
                          }}
                          style={(() => {
                            const r = CARE_REWARD_TOKEN_RADIUS;
                            const pos = warehouseRewardTokenOffset({
                              kind: "gear",
                              paired: true,
                              radius: r,
                            });
                            const capitalClear = -8;
                            return {
                              width: r * 2,
                              height: r * 2,
                              left: pos.left + capitalClear,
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
                          paired: true,
                          radius: r,
                          coinIndex: i,
                        });
                        const capitalClear = 8;
                        return (
                          <motion.div
                            key={`warehouse-coin-${i}`}
                            role="button"
                            tabIndex={0}
                            aria-label="Собрать монетку дохода"
                            className="tree-apple tree-apple-pending tree-apple-coin warehouse-reward-drop"
                            whileTap={{ scale: 1.12 }}
                            onClick={() => handleAppleClick(i)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleAppleClick(i);
                              }
                            }}
                            initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{
                              opacity: 0,
                              scale: 0.2,
                              y: -56,
                              transition: { duration: 0.42, ease: "easeIn" },
                            }}
                            transition={{
                              duration: WAREHOUSE_REWARD_DROP_S,
                              ease: [0.22, 0.8, 0.36, 1],
                            }}
                            style={{
                              width: r * 2,
                              height: r * 2,
                              left: pos.left + capitalClear,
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
    );
  }

  function renderFactoryRewardTokens() {
    if (rewardCoinHost !== "factory") return null;
    if (!showApples && !showFactoryJuiceToken) return null;
    const radius = Math.round(CARE_REWARD_TOKEN_RADIUS * 1.15);
    return (
      <div
        className={`tree-apples-overlay tree-apples-overlay-active${rewardCollecting ? " tree-apples-overlay--collecting" : ""}`}
        data-factory-reward-coin="true"
      >
        <AnimatePresence>
          {showFactoryJuiceToken ? (
            <motion.div
              key="factory-juice-reward"
              role="button"
              tabIndex={0}
              aria-label="Собрать сок"
              className="tree-apple tree-apple-pending tree-apple-juice warehouse-reward-drop"
              data-factory-reward-juice="true"
              whileTap={{ scale: 1.12 }}
              onClick={handleFactoryJuiceCollect}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleFactoryJuiceCollect();
                }
              }}
              initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                scale: 0.2,
                y: -56,
                transition: { duration: 0.42, ease: "easeIn" },
              }}
              transition={{
                duration: WAREHOUSE_REWARD_DROP_S,
                ease: [0.22, 0.8, 0.36, 1],
              }}
              style={(() => {
                const pos = warehouseRewardTokenOffset({
                  kind: "gear",
                  paired: true,
                  radius,
                });
                const capitalClear = -10;
                return {
                  width: radius * 2,
                  height: radius * 2,
                  left: pos.left + capitalClear,
                  top: pos.top,
                  marginLeft: pos.marginLeft,
                  marginTop: pos.topMargin,
                };
              })()}
            >
              <img
                src={factoryJuiceArtUrl}
                alt=""
                draggable={false}
                data-reward-kind="juice"
              />
            </motion.div>
          ) : null}
          {showApples
            ? Array.from({ length: appleCount }, (_, i) => {
                if (collectedAppleIndices.includes(i)) return null;
                const pos = warehouseRewardTokenOffset({
                  kind: "coin",
                  paired: true,
                  radius,
                  coinIndex: i,
                });
                const capitalClear = 10;
                return (
                  <motion.div
                    key={`factory-coin-${i}`}
                    role="button"
                    tabIndex={0}
                    aria-label="Собрать монетку дохода"
                    className="tree-apple tree-apple-pending tree-apple-coin warehouse-reward-drop"
                    whileTap={{ scale: 1.12 }}
                    onClick={() => handleAppleClick(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleAppleClick(i);
                      }
                    }}
                    initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{
                      opacity: 0,
                      scale: 0.2,
                      y: -56,
                      transition: { duration: 0.42, ease: "easeIn" },
                    }}
                    transition={{
                      duration: WAREHOUSE_REWARD_DROP_S,
                      ease: [0.22, 0.8, 0.36, 1],
                    }}
                    style={{
                      width: radius * 2,
                      height: radius * 2,
                      left: pos.left + capitalClear,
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
    );
  }

  function handleGoToProductionRewards() {
    const tutorialWarehouse = tutorialWarehouseRewardRef.current;
    tutorialWarehouseRewardRef.current = false;
    const tutorialFactory = tutorialFactoryRewardRef.current;
    tutorialFactoryRewardRef.current = false;
    if (!tutorialDone && !tutorialWarehouse && !tutorialFactory) return;
    if (tutorialWarehouse || tutorialFactory) setTutorialShowLevelBadge(true);
    const rawPayout = productionPayoutRef.current;
    productionPayoutRef.current = null;
    const payout = {
      xp: rawPayout?.xp ?? 0,
      base: tutorialWarehouse || tutorialFactory ? 1 : rawPayout?.base ?? 0,
      bonus: tutorialWarehouse || tutorialFactory ? 0 : rawPayout?.bonus ?? 0,
      playerXp: rawPayout?.playerXp ?? 0,
      playerLevel: rawPayout?.playerLevel ?? 1,
      gearAward: rawPayout?.gearAward,
      juiceAward: rawPayout?.juiceAward,
    };
    const productionKind = lastCompletedActivityRef.current;
    const gearAward = parseWarehouseGearAward(payout.gearAward);
    const juiceAward = tutorialFactory
      ? Math.max(1, parseWarehouseGearAward(payout.juiceAward))
      : parseWarehouseGearAward(payout.juiceAward);
    const showJuiceToken =
      productionKind === "water" &&
      (juiceAward > 0 || juiceProgressHoldRef.current);
    if (productionKind === "fertilizer") {
      if (gearAward > 0) {
        warehouseGearAwardRef.current = gearAward;
        setWarehouseGearAward(gearAward);
        if (
          fieldRewardTokenStillDue(
            loadFieldRewardCollected(),
            fieldRewardKeyNow(),
            "gear",
          )
        ) {
          warehouseGearCollectedRef.current = false;
          playWarehouseGearProgressAward();
        } else {
          warehouseGearCollectedRef.current = true;
        }
      }
    }
    if (productionKind === "water") {
      factoryJuiceAwardRef.current = juiceAward;
    }
    if (!rawPayout) {
      if (juiceProgressHoldRef.current) playFactoryJuiceProgressAward();
      if (!tutorialWarehouse && !tutorialFactory) return;
    }

    setRewardCoinHost(
      productionKind === "fertilizer"
        ? "warehouse"
        : productionKind === "water"
          ? "factory"
          : "tree",
    );

    if (payout.xp > 0) {
      setSessionScores({
        water: 0,
        sun: 0,
        fert: 0,
        xp: payout.xp,
        base: payout.base,
        bonus: payout.bonus,
        mm: 0,
      });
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
      if (
        productionKind === "fertilizer" &&
        gearAward > 0 &&
        fieldRewardTokenStillDue(
          loadFieldRewardCollected(),
          fieldRewardKeyNow(),
          "gear",
        )
      ) {
        setShowWarehouseGearToken(true);
      }
      let juicePopupArmed = false;
      if (
        showJuiceToken &&
        fieldRewardTokenStillDue(
          loadFieldRewardCollected(),
          fieldRewardKeyNow(),
          "juice",
        )
      ) {
        factoryJuiceCollectedRef.current = false;
        setShowFactoryJuiceToken(true);
      } else if (showJuiceToken) {
        factoryJuiceCollectedRef.current = true;
      } else if (
        productionKind === "water" &&
        juiceStoreLinesRef.current.length > 0
      ) {
        const lines = juiceStoreLinesRef.current;
        juiceStoreLinesRef.current = [];
        const generation = beginRewardCredit("juice");
        setJuiceRewardLines(lines);
        setJuiceGainAnchor(measureFactoryJuiceCreditAnchor());
        setJuiceGainPopup(1);
        if (juiceCreditTimerRef.current) {
          clearTimeout(juiceCreditTimerRef.current);
        }
        juiceCreditTimerRef.current = window.setTimeout(() => {
          juiceCreditTimerRef.current = null;
          if (rewardCreditPlaybackRef.current.generation !== generation) return;
          if (!retireRewardCredit(generation)) return;
          setJuiceGainPopup(0);
          setJuiceRewardLines([]);
          setJuiceGainAnchor(null);
          finishCareRewardView();
        }, WAREHOUSE_GEAR_GAIN_MS);
        juicePopupArmed = true;
      }
      const coinSlots = careRewardIncomeCoinSlots(payout.base, payout.bonus);
      if (coinSlots <= 0) {
        if (gearAward > 0 || showJuiceToken) scheduleTreeRewardAutoCollect();
        else if (!juicePopupArmed) finishCareRewardView();
        return;
      }
      rewardWaveHasIncomeCoinRef.current = true;
      setAppleCount(coinSlots);
      appleCountRef.current = coinSlots;
      careAppleAwardRef.current = 0;
      const alreadyApples = collectedFieldAppleIndices(
        coinSlots,
        loadFieldRewardCollected(),
        fieldRewardKeyNow(),
      );
      collectedAppleIndicesRef.current = alreadyApples;
      setCollectedAppleIndices(alreadyApples);
      if (alreadyApples.length >= coinSlots) {
        rewardAppleWaveActiveRef.current = false;
        return;
      }
      applesCreditedThisWaveRef.current = 0;
      rewardAppleWaveActiveRef.current = true;
      setShowApples(true);
      scheduleTreeRewardAutoCollect();
    }, payout.xp > 0 ? 1600 : 200);
    growthTimeoutsRef.current.push(coinTimer);
  }

  /** After the sun apple and coin leave, open the factory speech once. */
  function openTutorialFactoryAfterSunReward() {
    if (!tutorialSunRewardArmedRef.current) return;
    if (
      tutorialNextLotBlocked({
        rewardsVisible:
          showApplesRef.current ||
          showFactoryJuiceTokenRef.current ||
          showWarehouseGearTokenRef.current,
        rewardAnimating: rewardCreditPlaybackRef.current.kind != null,
        pendingReward:
          (stateRef.current.game.pendingBaseReward ?? 0) > 0 ||
          (stateRef.current.game.pendingBonusReward ?? 0) > 0,
      })
    ) {
      return;
    }
    tutorialSunRewardArmedRef.current = false;
    setFactorySpeechIndex((index) => (index >= 0 ? index : 0));
  }

  /** Stage-8 sun catch: one apple token and one coin. The click credits three apples. XP matches the gear activity. */
  function handleGoToTutorialAppleRewards() {
    unfreezeTutorialTreeClock();
    // Factory building waits until this apple and coin are collected.
    tutorialSunRewardArmedRef.current = true;
    lastCompletedActivityRef.current = "sun";
    const rawPayout = productionPayoutRef.current;
    productionPayoutRef.current = null;
    const xp = Math.max(0, Math.floor(rawPayout?.xp ?? 0));
    const playerXp = Math.max(0, Math.floor(rawPayout?.playerXp ?? 0));
    const playerLevel = Math.max(1, Math.floor(rawPayout?.playerLevel ?? 1));
    setTutorialShowLevelBadge(true);
    setRewardCoinHost("tree");
    applePresentationOnlyRef.current = false;
    careAppleAwardRef.current = 3;
    applesCreditedThisWaveRef.current = 0;
    rewardWaveHasIncomeCoinRef.current = true;
    rewardAppleWaveActiveRef.current = true;
    setAppleCount(2);
    appleCountRef.current = 2;
    collectedAppleIndicesRef.current = [];
    setCollectedAppleIndices([]);
    setFlyingAppleIndices([]);
    setShowApples(true);
    setSkyHudClosed(true);
    setFieldMode("care");
    setSessionScores({
      water: 0,
      sun: 0,
      fert: 0,
      xp,
      base: 1,
      bonus: 0,
      mm: 0,
    });
    if (xp > 0) {
      setXpFlashAmount(xp);
      setShowXpPopup(true);
      const xpTimer = setTimeout(() => {
        const cur = stateRef.current;
        commitState({
          ...cur,
          game: {
            ...cur.game,
            playerXP: playerXp || (cur.game.playerXP ?? 0) + xp,
            playerLevel: playerLevel || cur.game.playerLevel,
          },
        });
        setXpGainAmount(xp);
        setShowXpPopup(false);
      }, 1400);
      growthTimeoutsRef.current.push(xpTimer);
    }
    scheduleTreeRewardAutoCollect();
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
      /** Tokens to show when no whole apple was stored. */
      visualApples?: number;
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
    const visualHint = Math.max(
      0,
      Math.floor(Number(scoresOverride?.visualApples) || 0),
    );
    rewardWaveHasIncomeCoinRef.current = coinSlots > 0;
    careAppleAwardRef.current = redApples;
    const visualReds = redApples > 0 ? 1 : visualHint > 0 ? 1 : 0;
    applePresentationOnlyRef.current = redApples <= 0 && visualReds > 0;
    const newAppleCount = visualReds + coinSlots;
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
      // The activity already closed the object window. Tokens fall on the field.
      const appleTimer = setTimeout(() => {
        setShowGrowthAnim(false);
        const alreadyApples = collectedFieldAppleIndices(
          appleCountRef.current,
          loadFieldRewardCollected(),
          fieldRewardKeyNow(),
        );
        collectedAppleIndicesRef.current = alreadyApples;
        setCollectedAppleIndices(alreadyApples);
        applesCreditedThisWaveRef.current = 0;
        if (
          appleCountRef.current <= 0 ||
          alreadyApples.length >= appleCountRef.current
        ) {
          rewardAppleWaveActiveRef.current = false;
          if (appleCountRef.current <= 0) finishCareRewardView();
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
        const nextXp =
          px.playerXpAbsolute !== undefined
            ? px.playerXpAbsolute
            : (cur.game.playerXP ?? 0) + px.xpGained;
        const nextLevel = calcLevel(nextXp);
        prevLevelRef.current = Math.max(prevLevelRef.current, nextLevel);
        commitState({
          ...cur,
          game: {
            ...cur.game,
            playerXP: nextXp,
            playerLevel: nextLevel,
            xpHistory: (px.xpHistory as typeof cur.game.xpHistory) ?? cur.game.xpHistory,
          },
        });
        if (scores && scores.xp > 0) setXpGainAmount(scores.xp);
        if (px.levelUp && nextLevel) setLevelUpData({ level: nextLevel });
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
    const tutorialWarehouseGear =
      !tutorialDoneRef.current &&
      tutorialStep === "plant-sprout" &&
      type === "fertilizer";
    const tutorialAppleSun =
      !tutorialDoneRef.current &&
      tutorialStep === "plant-sprout" &&
      type === "sun" &&
      warehouseTourPhase === "done" &&
      appleSpeechIndex === 2;
    const tutorialFactoryWater =
      !tutorialDoneRef.current &&
      tutorialStep === "plant-sprout" &&
      type === "water" &&
      warehouseTourPhase === "done" &&
      factoryBuildStep &&
      factorySpeechIndex === 2;
    if (tutorialAppleSun) tutorialSunRewardArmedRef.current = true;
    const yardSpeechWasWaiting = dvorishcheSpeechIndex < 0;
    if (tutorialFactoryWater) {
      tutorialFactoryJuiceShownRef.current = true;
      tutorialFactoryRewardRef.current = true;
      // Stay on the juice speech until the reward is actually collected.
      // The yard line opens from the collected-reward effect.
      setTutorialShowLevelBadge(true);
      setSuppressCareSky(true);
      setFieldMode("care");
      setSkyHudClosed(true);
    }
    if (tutorialWarehouseGear) {
      setTutorialShowLevelBadge(true);
      resumeTutorialWarehouseClock(farmCapital.storage);
      tutorialWarehouseRewardRef.current = true;
      setSuppressCareSky(true);
      setWarehouseStockOpen(false);
      clearWarehouseCapacityGain();
      setFieldMode("care");
      setSkyHudClosed(true);
    }
    if (tutorialDoneRef.current) setSkyHudClosed(true);
    const safe = coerceMinigameSkillScore(skillScore);
    if (type === "water")      waterScoreRef.current = safe;
    if (type === "sun")        sunScoreRef.current = safe;
    if (type === "fertilizer") fertilizerScoreRef.current = safe;
    // The speech tutorial stays on Max's lines. The old care sequence
    // (result fill, «удобрение пройдено», completion card) must not start.
    if (!tutorialDoneRef.current && tutorialStep === "plant-sprout") {
      if (useV3RootsUi) {
        const session = stateRef.current.game.v3Roots?.careSession;
        const isV3Activity =
          session != null &&
          session.activity === type &&
          (session.status === "active" || session.status === "completed");
        if (isV3Activity && session.status === "completed") {
          setV3PendingAck(type);
          if (shouldAutoAckV3CareActivity(type, false)) {
            window.setTimeout(() => {
              void acknowledgeV3CareActivityOnce(type);
            }, 0);
          }
        } else if (isV3Activity) {
          const skill = minigameScoreToV3Skill(safe);
          const finished = await finishV3CareActivityWithSkill(type, skill, safe, count, {
            skipResultFill: true,
            fixedTutorialReward: tutorialAppleSun || tutorialFactoryWater,
          });
          if (type === "fertilizer" && tutorialWarehouseRewardRef.current) {
            if (finished) {
              handleGoToProductionRewards();
              setWarehouseTourPhase("redistribute");
              setRedistributeSpeechIndex(V3_TUTORIAL_GEAR_REWARD_INDEX);
            } else {
              tutorialWarehouseRewardRef.current = false;
            }
          }
          if (tutorialAppleSun && finished) {
            handleGoToTutorialAppleRewards();
          }
          if (tutorialFactoryWater && finished) {
            handleGoToProductionRewards();
          } else if (tutorialFactoryRewardRef.current) {
            tutorialFactoryRewardRef.current = false;
            if (tutorialFactoryWater) {
              tutorialFactoryJuiceShownRef.current = false;
              if (yardSpeechWasWaiting) setDvorishcheSpeechIndex(-1);
            }
          }
        }
      }
      if (tutorialWarehouseRewardRef.current) {
        tutorialWarehouseRewardRef.current = false;
      }
      if (tutorialFactoryRewardRef.current) {
        tutorialFactoryRewardRef.current = false;
        tutorialFactoryJuiceShownRef.current = false;
        if (tutorialFactoryWater && yardSpeechWasWaiting) setDvorishcheSpeechIndex(-1);
      }
      return;
    }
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
      const incomeObject =
        rewardCoinHost === "warehouse"
          ? "storage"
          : rewardCoinHost === "factory"
            ? "juice"
            : farmActivityIncomeObjectForFieldMode(viewMode);
      const result = await api.claimAll(applesCollected, incomeObject);
      const total = result.totalAmount ?? 0;
      const cur = stateRef.current;
      const today = new Date().toLocaleDateString("ru-RU");
      // Вставляем новые записи в НАЧАЛО массива (поддерживаем DESC-порядок как в БД).
      // Бонус идёт первым — у него выше id в таблице (вставляется после base).
      const newEntries: {
        date: string;
        amount: number;
        type: "base" | "bonus";
        source: IncomeHistorySource;
      }[] = [];
      if ((result.bonusAmount ?? 0) > 0)
        newEntries.push({ date: today, amount: result.bonusAmount, type: "bonus", source: incomeObject });
      if ((result.baseAmount ?? 0) > 0)
        newEntries.push({ date: today, amount: result.baseAmount, type: "base", source: incomeObject });
      const newHistory = [...newEntries, ...cur.history];
      // Money + apples only. Tree mm is applied on the +мм accrual beat
      // (handleGoToRewards) — never with the income coin / claimAll.
      // Prefer server absolute apple total after claim — but never jump the
      // basket while red apples are still on the tree (coin-first path).
      const redsInWave = careRewardRedCount();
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
      const withDelta = applyCycleDurationDeltaCommit(
        cur,
        result.cycleDurationDelta,
      );
      commitState({
        ...withDelta,
        balances: {
          ...withDelta.balances,
          balance:
            typeof result.balance === "number"
              ? result.balance
              : incomeObject === "tree"
                ? withDelta.balances.balance + total
                : withDelta.balances.balance,
          vaultBalance:
            typeof result.vaultBalance === "number"
              ? result.vaultBalance
              : withDelta.balances.vaultBalance ?? 0,
          earned:
            typeof result.earned === "number"
              ? result.earned
              : withDelta.balances.earned + total,
          farmCapital: nextFarm,
        },
        game: {
          ...withDelta.game,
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
      source: IncomeHistorySource | null;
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
          source: incomeHistorySourceFromRow(item),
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
          source: mergeIncomeHistorySources(
            incomeHistorySourceFromRow(item),
            incomeHistorySourceFromRow(next),
          ),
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
          source: mergeIncomeHistorySources(
            incomeHistorySourceFromRow(item),
            incomeHistorySourceFromRow(next),
          ),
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
          source: incomeHistorySourceFromRow(item),
        });
      } else if (type === "metelka") {
        sessions.push({
          date,
          base: 0,
          bonus: 0,
          total: item.amount,
          kind: "metelka",
          source: incomeHistorySourceFromRow(item),
        });
      } else {
        sessions.push({
          date,
          base: type === "excess_base" ? item.amount : 0,
          bonus: type === "excess_bonus" ? item.amount : 0,
          total: item.amount,
          kind: "excess",
          source: incomeHistorySourceFromRow(item),
        });
      }
      i += 1;
    }
    sessions.reverse();
    return sessions;
  })();

  const fertilizerRootSeconds = Math.max(
    0,
    Number(game.v3Roots?.roots?.fertilizer?.seconds) || 0,
  );
  const fertilizerReserveSeconds = Math.max(
    0,
    Number(game.v3Roots?.reserves?.fertilizer?.seconds) || 0,
  );
  const tutorialWarehouseAccel =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    warehouseTourPhase === "redistribute" &&
    redistributeSpeechIndex === V3_TUTORIAL_ROCKET_SPEECH_INDEX;
  const tutorialSunCareDone =
    game.v3Roots?.careCycle?.activities?.sun?.completed === true;
  const tutorialAppleAccel =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    warehouseTourPhase === "done" &&
    tutorialTreeBuilt &&
    appleSpeechIndex === 2 &&
    !tutorialSunCareDone;
  const tutorialFactoryAccel =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    warehouseTourPhase === "done" &&
    factoryBuildStep &&
    factorySpeechIndex === 2;
  const tutorialYardAccel =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    warehouseTourPhase === "done" &&
    dvorishcheBuildStep &&
    dvorishcheSpeechIndex === V3_TUTORIAL_YARD_ACTION_INDEX;
  const tutorialGearBrief =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    warehouseTourPhase === "redistribute" &&
    redistributeSpeechIndex === V3_TUTORIAL_GEAR_BRIEF_INDEX &&
    !activeMinigame &&
    !tutorialObjectWindowOpen;
  const tutorialGearReward =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    warehouseTourPhase === "redistribute" &&
    redistributeSpeechIndex === V3_TUTORIAL_GEAR_REWARD_INDEX &&
    !activeMinigame &&
    !tutorialObjectWindowOpen;
  const sunRootSeconds = Math.max(
    0,
    Number(game.v3Roots?.roots?.sun?.seconds) || 0,
  );
  const sunReserveSeconds = Math.max(
    0,
    Number(game.v3Roots?.reserves?.sun?.seconds) || 0,
  );
  const waterRootSeconds = Math.max(
    0,
    Number(game.v3Roots?.roots?.water?.seconds) || 0,
  );
  const waterReserveSeconds = Math.max(
    0,
    Number(game.v3Roots?.reserves?.water?.seconds) || 0,
  );
  // The intro used to leave exactly 5s or 10s on water. Those cells are not
  // factory energy. Rocket rows and later clock seconds are larger or collected.
  const factoryRootSeconds =
    !tutorialDone &&
    waterReserveSeconds === 0 &&
    (waterRootSeconds === 5 || waterRootSeconds === 10)
      ? 0
      : waterRootSeconds;
  const energyOutlineTones = tutorialDone
    ? {
        tree: resolveObjectEnergyOutline(
          objectEnergyStockSeconds(sunRootSeconds, sunReserveSeconds),
          game.v3Roots?.roots?.sun?.origin,
          game.v3Roots?.reserves?.sun?.origin,
        ),
        warehouse: resolveObjectEnergyOutline(
          objectEnergyStockSeconds(
            fertilizerRootSeconds,
            fertilizerReserveSeconds,
          ),
          game.v3Roots?.roots?.fertilizer?.origin,
          game.v3Roots?.reserves?.fertilizer?.origin,
        ),
        factory:
          factoryCoveredSeconds(factory.loadedApples, factory.stage) >=
          V3_FACTORY_T_MIN
            ? resolveObjectEnergyOutline(
                objectEnergyStockSeconds(factoryRootSeconds, waterReserveSeconds),
                game.v3Roots?.roots?.water?.origin,
                game.v3Roots?.reserves?.water?.origin,
              )
            : null,
        dvorishche: resolveYardEnergyOutline(
          objectEnergyStockSeconds(
            yardEnergyCloud.cellSeconds +
              (game.v2Excess?.session?.active === true
                ? 0
                : debugStagedCellSeconds),
            yardEnergyCloud.reserveSeconds,
          ),
        ),
      }
    : undefined;
  // Cells show root energy. «Накоплено» shows the reserve after a cell click.
  const warehouseRoots = game.v3Roots;
  const objectEnergyFillMaxSeconds = resolveObjectEnergyFillMaxSeconds(game.v3Roots);
  const energyCloudFills = {
    tree: objectEnergyCloudFillRatio(
      objectEnergyStockSeconds(sunRootSeconds, sunReserveSeconds),
      objectEnergyFillMaxSeconds,
    ),
    warehouse: objectEnergyCloudFillRatio(
      objectEnergyStockSeconds(fertilizerRootSeconds, fertilizerReserveSeconds),
      objectEnergyFillMaxSeconds,
    ),
    factory: objectEnergyCloudFillRatio(
      objectEnergyStockSeconds(factoryRootSeconds, waterReserveSeconds),
      objectEnergyFillMaxSeconds,
    ),
    dvorishche: objectEnergyCloudFillRatio(
      objectEnergyStockSeconds(
        yardEnergyCloud.cellSeconds +
          (game.v2Excess?.session?.active === true ? 0 : debugStagedCellSeconds),
        yardEnergyCloud.reserveSeconds,
      ),
      V2_EXCESS_PRESET_MAX,
    ),
  };
  const careWindowBusy = v3CareBusy || actionLoading;
  const warehouseActivate = resolveV3CareWindowActivate({
    activity: "fertilizer",
    v3Roots: warehouseRoots,
    busy: careWindowBusy,
    tutorialLocked:
      useV3 &&
      !tutorialWarehouseAccel &&
      isV3TutorialActivitiesInteractionLocked(tutorialStep, tutorialDone),
    excess: game.v2Excess,
    tutorialDone,
  });
  const appleActivate = resolveV3CareWindowActivate({
    activity: "sun",
    v3Roots: warehouseRoots,
    busy: careWindowBusy,
    tutorialLocked:
      useV3 &&
      !tutorialAppleAccel &&
      isV3TutorialActivitiesInteractionLocked(tutorialStep, tutorialDone),
    excess: game.v2Excess,
    tutorialDone,
  });
  const showAppleWindow =
    viewMode === "care" &&
    (tutorialDone || tutorialTreeBuilt) &&
    !suppressCareSky;
  const factoryActivate = resolveV3CareWindowActivate({
    activity: "water",
    v3Roots: warehouseRoots,
    busy: factoryFillBusy || factoryChargeAnimating || careWindowBusy,
    tutorialLocked:
      useV3 &&
      !tutorialFactoryAccel &&
      isV3TutorialActivitiesInteractionLocked(tutorialStep, tutorialDone),
    excess: game.v2Excess,
    tutorialDone,
    factoryLoadedApples: factory.loadedApples,
    factoryStage: factory.stage,
  });
  const factoryFillDisabled =
    factoryFillBusy ||
    factoryChargeAnimating ||
    v3CareBusy ||
    actionLoading ||
    warehouseRoots == null ||
    isV3CareSessionBlocking(warehouseRoots) ||
    !canFillFactory({
      factory,
      warehouseApples: warehouse.apples,
      locked: warehouseRoots != null && isV3CareSessionBlocking(warehouseRoots),
      busy: factoryFillBusy || v3CareBusy || actionLoading,
    });
  const warehouseFull = warehouseIsFull(warehouse.used, warehouse.capacity);
  const showFactoryWindow =
    viewMode === "factory" &&
    (tutorialDone || factoryBuildStep) &&
    !suppressCareSky;
  const showDvorishcheWindow =
    viewMode === "dvorishche" &&
    (tutorialDone || dvorishcheBuildStep) &&
    !suppressCareSky;
  const buildPlotsLocked = !tutorialDone && tutorialStep === "plant-sprout";
  const showVaultOnField = tutorialDone || vaultPlaced;
  const buildStubIds = [
    ...(buildPlotsLocked
      ? (sproutPlanted
          ? (["factory", "warehouse", "dvorishche"] as const)
          : (["tree", "factory", "warehouse", "dvorishche"] as const)
        ).filter(
          (id) =>
            (id !== "warehouse" || !warehousePlaced) &&
            (id !== "factory" || !factoryBuildStep) &&
            (id !== "dvorishche" || !dvorishcheBuildStep),
        )
      : []),
    ...(!showVaultOnField ? (["vault"] as const) : []),
  ];

  const avgPercent = computeAverageIncomePercent(sessionHistory);
  const tutorialHighlights = resolveTutorialHighlights({
    tutorialDone,
    tutorialStep,
    speechCovered: tutorialSpeechCovered,
    farmerSpeechIndex,
    warehouseTourPhase,
    warehouseTourIndex,
    redistributeSpeechIndex,
    appleSpeechIndex,
    factorySpeechIndex,
    dvorishcheSpeechIndex,
    tutorialTreeBuilt,
    vaultPlaced,
    warehousePlaced,
    factoryBuildStep,
    dvorishcheBuildStep,
    sproutPlanted,
    appleTreeStep,
    showWarehouseGearToken,
    showApples,
    showFactoryJuiceToken,
    pendingReward:
      (game.pendingBaseReward ?? 0) > 0 ||
      (game.pendingBonusReward ?? 0) > 0,
    stage4VaultClosed,
    stage7CapitalMoved,
    stage7WarehouseOpened,
    stage8CapitalMoved: (Number(farmCapital.tree) || 0) > 0,
    stage8TreeOpened,
    stage9FactoryFunded: (Number(farmCapital.juice) || 0) > 0,
    factoryCareDone:
      game.v3Roots?.careCycle?.activities?.water?.completed === true,
    viewMode,
    skyClosed: skyHudClosed,
    accelWarehouse: tutorialWarehouseAccel,
    accelApple: tutorialAppleAccel,
    accelFactory: tutorialFactoryAccel,
    accelYard: tutorialYardAccel,
    warehouseBoostLanded:
      warehouseBoostLanded ||
      fertilizerRootSeconds >= V3_VISUAL_SCALE_SECONDS,
    appleBoostLanded:
      appleBoostLanded || sunRootSeconds >= V3_VISUAL_SCALE_SECONDS,
    factoryBoostLanded:
      factoryBoostLanded || waterRootSeconds >= V3_VISUAL_SCALE_SECONDS,
    yardBoostLanded: tutorialYardCellSeconds != null,
    factoryRocketUsed,
    factoryRootSeconds,
    factoryChargeReady:
      factoryCoveredSeconds(factory.loadedApples, factory.stage) >=
      V3_CARE_PLAYABLE_MIN_SECONDS,
  });

  return (
    <div
      className={`game-page${!tutorialDone ? " game-page-tutorial" : ""}${
        tutorialGearBrief ? " tutorial-gear-brief" : ""
      }${tutorialGearReward ? " tutorial-gear-reward" : ""}`}
      style={{ ["--tutorial-farewell" as string]: `${TUTORIAL_FAREWELL_MS}ms` }}
    >
      {/* PLAY FIELD — full-bleed sky; gear floats top-right (no top nav bar) */}
      <div
        className={`game-area kapitsa-stage${
          useUndergroundRootsScene ? " game-area--v2-mocks" : ""
        }${useV3RootsUi ? " game-area--v3-roots" : ""}${
          undergroundRootsMasked ? " game-area--underground-masked" : ""
        }${rewardCollecting ? " game-area--reward-collecting" : ""        }${
          metelkaFieldOnly ? " game-area--metelka-cleaning" : ""
        }${
          excessCleaning ? " game-area--metelka-play" : ""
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
        data-warehouse-tour={warehouseTourBeat ?? undefined}
        data-apple-window={showAppleWindow ? "true" : undefined}
        data-factory-window={showFactoryWindow ? "true" : undefined}
        data-dvorishche-window={showDvorishcheWindow ? "true" : undefined}
        data-excess-ledger-grey={excessUiGrey ? "true" : undefined}
        data-underground-masked={
          undergroundRootsMasked ? "true" : undefined
        }
        data-reward-collecting={rewardCollecting ? "true" : undefined}
      >
        <div className="field-world" data-field-world="true">
        <div className="field-world-scale" data-field-world-scale="true">
        <GameAreaBg />
        <FieldPathLayer />
        <FieldIsoTileLayer
          hiddenIds={[
            ...buildStubIds,
            ...(tutorialBuild?.phase === "constructing" ? [tutorialBuild.id] : []),
          ]}
          highlightIds={tutorialHighlights.fieldPads}
          stillHighlightIds={
            tutorialHighlights.rocketPad ? [tutorialHighlights.rocketPad] : []
          }
          revealIds={[
            ...(vaultAppear ? (["vault"] as const) : []),
            ...(warehouseAppear ? (["warehouse"] as const) : []),
            ...(treeAppear ? (["tree"] as const) : []),
            ...(factoryAppear ? (["factory"] as const) : []),
            ...(dvorishcheAppear ? (["dvorishche"] as const) : []),
          ]}
          revealStyles={{
            ...(vaultAppear && vaultAppearStyle
              ? { vault: vaultAppearStyle }
              : {}),
            ...(warehouseAppear && warehouseAppearStyle
              ? { warehouse: warehouseAppearStyle }
              : {}),
            ...(treeAppear && treeAppearStyle
              ? { tree: treeAppearStyle }
              : {}),
            ...(factoryAppear && factoryAppearStyle
              ? { factory: factoryAppearStyle }
              : {}),
            ...(dvorishcheAppear && dvorishcheAppearStyle
              ? { dvorishche: dvorishcheAppearStyle }
              : {}),
          }}
        />
        <FieldObjectEnergyCloudLayer
          hiddenIds={[
            ...buildStubIds,
            ...(tutorialBuild?.phase === "constructing" ? [tutorialBuild.id] : []),
          ]}
          clouds={
            energyOutlineTones
              ? {
                  tree: energyOutlineTones.tree
                    ? {
                        tone: energyOutlineTones.tree,
                        fillRatio: energyCloudFills.tree,
                      }
                    : null,
                  warehouse: energyOutlineTones.warehouse
                    ? {
                        tone: energyOutlineTones.warehouse,
                        fillRatio: energyCloudFills.warehouse,
                      }
                    : null,
                  factory: energyOutlineTones.factory
                    ? {
                        tone: energyOutlineTones.factory,
                        fillRatio: energyCloudFills.factory,
                      }
                    : null,
                  dvorishche: energyOutlineTones.dvorishche
                    ? {
                        tone: energyOutlineTones.dvorishche,
                        fillRatio: energyCloudFills.dvorishche,
                      }
                    : null,
                }
              : undefined
          }
        />
        <FieldGrass />
        <FieldLogs />
        <FieldStumps />
        <FieldRocks />
        <FieldFences />
        <FieldStubLots />
        {buildStubIds.length > 0 ? (
          <FieldBuildStubs
            ids={buildStubIds}
            highlightVault={tutorialHighlights.buildVault}
            onBuildVault={() => {
              if (vaultPlaced || tutorialBuildRef.current) return;
              setVaultPlaced(true);
              startTutorialBuild("vault");
            }}
            highlightWarehouse={tutorialHighlights.buildWarehouse}
            onBuildWarehouse={() => {
              if (warehousePlaced || tutorialBuildRef.current) return;
              markTutorialWarehouseBuilt();
              setWarehousePlaced(true);
              startTutorialBuild("warehouse");
            }}
            onPlantTree={
              appleTreeStep &&
              buildLotArrived.tree &&
              !sproutPlanted &&
              !showWarehouseGearToken &&
              !showApples &&
              !tutorialNextLotBlocked({
                rewardsVisible: showFactoryJuiceToken,
                rewardAnimating: rewardCreditKind != null,
                pendingReward:
                  (game.pendingBaseReward ?? 0) > 0 ||
                  (game.pendingBonusReward ?? 0) > 0,
              })
                ? () => {
                    void handlePlantSprout();
                  }
                : undefined
            }
            highlightTree={tutorialHighlights.buildTree && buildLotArrived.tree}
            highlightFactory={
              tutorialHighlights.buildFactory && buildLotArrived.factory
            }
            onBuildFactory={() => {
              if (factoryBuildStep || tutorialBuildRef.current) return;
              if (factorySpeechIndex < 0 || !buildLotArrived.factory) return;
              if (
                tutorialNextLotBlocked({
                  rewardsVisible:
                    showApples ||
                    showFactoryJuiceToken ||
                    showWarehouseGearToken,
                  rewardAnimating: rewardCreditKind != null,
                  pendingReward:
                    (game.pendingBaseReward ?? 0) > 0 ||
                    (game.pendingBonusReward ?? 0) > 0,
                })
              ) {
                return;
              }
              markTutorialFactoryBuilt();
              setFactoryBuildStep(true);
              startTutorialBuild("factory");
            }}
            highlightDvorishche={
              tutorialHighlights.buildYard && buildLotArrived.dvorishche
            }
            onBuildDvorishche={() => {
              if (dvorishcheBuildStep) return;
              if (tutorialBuildRef.current) return;
              if (dvorishcheSpeechIndex < 0 || !buildLotArrived.dvorishche) return;
              if (showApples || showFactoryJuiceToken) return;
              if (rewardCreditKind != null) return;
              if ((game.pendingBaseReward ?? 0) > 0) return;
              if ((game.pendingBonusReward ?? 0) > 0) return;
              setDvorishcheBuildStep(true);
              startTutorialBuild("dvorishche");
            }}
            arrivingIds={(
              ["tree", "factory", "dvorishche"] as const
            ).filter((id) => {
              const arrived =
                id === "tree" || id === "factory" || id === "dvorishche"
                  ? buildLotArrived[id]
                  : true;
              return buildStubIds.includes(id) && !arrived;
            })}
            onArrived={(id) => {
              if (id !== "tree" && id !== "factory" && id !== "dvorishche") return;
              setBuildLotArrived((current) =>
                current[id] ? current : { ...current, [id]: true },
              );
            }}
            plantBusy={plantSproutBusy}
          />
        ) : null}
        {tutorialBuild?.phase === "constructing" || tutorialBuild?.phase === "revealing" ? (
          <FieldBuildProgress id={tutorialBuild.id} animate={tutorialBuild.phase === "constructing"} progress={tutorialBuild.phase === "revealing" ? 1 : 0} fadeOut={tutorialBuild.phase === "revealing"} />
        ) : null}
        <FieldLanterns />
        <FieldGroveTrees />
        <Mountain />
        <Pier />
        {/* Vault appears after the tutorial, or once it has been placed. */}
        {showVaultOnField && (
          <div
            className={`vault-field-host${
              collectingMetelkaCoin ? " vault-field-host--metelka-income" : ""
            }`}
            data-vault-field-host="true"
            style={vaultAppearStyle}
            {...fieldIsoHostAttrs("vault")}
          >
            <IsoAnchorMarker objectId="vault" />
            <VaultWidget
              vaultBalance={vaultBalance}
              totalCapital={
                vaultBalance + Math.max(0, Number(balances.balance) || 0)
              }
              onClick={
                (tutorialDone && canEnterVault(tutorialDone)) ||
                (tutorialStep === "plant-sprout" &&
                  vaultPlaced &&
                  !tutorialGearBrief &&
                  (farmerSpeechIndex >= 2 ||
                    warehouseTourPhase === "redistribute"))
                  ? () => enterFieldMode("vault")
                  : undefined
              }
            />
          </div>
        )}
        <Dvorishche
          plotLocked={buildPlotsLocked && !dvorishcheBuildStep}
          hostStyle={dvorishcheAppearStyle}
          onClick={
            (tutorialDone && canEnterDvorishche(tutorialDone)) ||
            (!tutorialDone &&
              dvorishcheBuildStep &&
              tutorialStep === "plant-sprout")
              ? () => enterFieldMode("dvorishche")
              : undefined
          }
          coin={
            <AnimatePresence>
              {metelkaCoinVisible ? (
                <MetelkaRewardCoin
                  key="metelka-reward-coin"
                  placement="dvorishche"
                  radius={Math.round(CARE_REWARD_TOKEN_RADIUS * 1.15)}
                  claiming={metelkaClaimBusy}
                  error={metelkaClaimError}
                  flyTo={metelkaCoinFlight}
                  onClaim={() => {
                    pulseRewardCollect("stone-coin");
                    handleClaimMetelkaPendingReward();
                  }}
                />
              ) : null}
            </AnimatePresence>
          }
        />
        {(tutorialDone || tutorialShowAppleBadge || buildPlotsLocked) && (
          <AppleBasket
            plotLocked={buildPlotsLocked && !warehousePlaced}
            hostStyle={warehouseAppearStyle}
            capital={farmCapital.storage}
            stage={warehouse.stage}
            dropHighlight={appleDropTargetActive}
            onWarehouseClick={
              (tutorialDone && canEnterWarehouse(tutorialDone)) ||
              (tutorialStep === "plant-sprout" &&
                warehousePlaced &&
                !tutorialGearBrief &&
                (warehouseTourPhase === "ready" ||
                  warehouseTourPhase === "redistribute" ||
                  tutorialTreeBuilt ||
                  (warehouseTourPhase === "idle" &&
                    farmerSpeechIndex >=
                      V3_TUTORIAL_FARMER_SPEECH.length - 1)))
                ? () => enterFieldMode("warehouse")
                : undefined
            }
            coin={
              <AnimatePresence>
                {renderWarehouseRewardTokens()}
              </AnimatePresence>
            }
            overlay={null}
          />
        )}
        {(tutorialDone || tutorialShowAppleBadge || buildPlotsLocked) && (
          <Factory
            plotLocked={buildPlotsLocked && !factoryBuildStep}
            hostStyle={factoryAppearStyle}
            capital={farmCapital.juice}
            stage={factory.stage}
            onClick={
              (tutorialDone && canEnterFactory(tutorialDone)) ||
              (!tutorialDone &&
                factoryBuildStep &&
                tutorialStep === "plant-sprout")
                ? () => enterFieldMode("factory")
                : undefined
            }
            coin={renderFactoryRewardTokens()}
          />
        )}
        {excessCleaning && metelkaFinishError ? (
              <div
                data-metelka-finish-error="true"
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  bottom: 72,
                  zIndex: 270,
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
                      void handleCloseMetelka();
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
        <MetelkaRewardFloatHost floats={metelkaRewardFloats} />
        {/* Brown soil only for legacy v2 underground scene. */}
        {useUndergroundRootsScene && !useV3RootsUi && (
          <div className="v2-underground-zone" aria-hidden="true">
            <UndergroundSoilArt />
          </div>
        )}
        {useV2MockRootsLayer && <EconomyV2MockLayer />}
        <div
          className={`game-tree-wrap${showGrowthAnim ? " tree-growing" : ""}${
            !sproutPlanted ? " game-tree-wrap--no-sprout" : ""
          }${buildPlotsLocked && !sproutPlanted ? " game-tree-wrap--stub" : ""}`}
          data-tree-stage={currentStage}
          data-sprout-planted={sproutPlanted ? "true" : "false"}
          style={treeAppearStyle}
          {...fieldIsoHostAttrs("tree")}
        >
          <IsoAnchorMarker objectId="tree" />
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
          <div style={{ display: "inline-block" }}>
            <button
              type="button"
              className={`tree-wrapper${
                tutorialDone || tutorialTreeBuilt
                  ? " tree-wrapper--hit"
                  : " tree-wrapper--tutorial-locked"
              }`}
              data-tree-hud-hit={tutorialDone || tutorialTreeBuilt ? "true" : "false"}
              data-tree-tutorial-locked={
                tutorialDone || tutorialTreeBuilt ? undefined : "true"
              }
              aria-label="Ряд активности"
              aria-disabled={tutorialDone || tutorialTreeBuilt ? undefined : true}
              onClick={() => {
                if (!tutorialDone && !tutorialTreeBuilt) return;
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
                    initial={
                      skipTreeStageEnter ? false : { scale: 0.94, opacity: 0 }
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 1.04, opacity: 0 }}
                    transition={
                      skipTreeStageEnter
                        ? { duration: 0 }
                        : {
                            duration: TREE_STAGE_CROSSFADE_S,
                            ease: "easeInOut",
                          }
                    }
                  >
                    <AppleTreeStage1Art />
                  </motion.div>
                </AnimatePresence>
              </div>
              {tutorialDone || tutorialTreeBuilt ? (
                <FieldObjectCapital amount={farmCapital.tree} />
              ) : null}
            </button>
          </div>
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
            {showApples && rewardCoinHost === "tree" && (
              <div
                className={`tree-apples-overlay tree-apples-overlay-active${rewardCollecting ? " tree-apples-overlay--collecting" : ""}`}
                style={{ width: STAGE_DIMS[currentStage][0], height: STAGE_DIMS[currentStage][1] }}
              >
                <div
                  className="tree-reward-coin-slot tree-reward-coin-slot--base"
                  data-tree-reward-slot="true"
                >
                <AnimatePresence>
                  {Array.from({ length: appleCount }, (_, i) => {
                    if (collectedAppleIndices.includes(i)) return null;
                    const isCoin =
                      rewardWaveHasIncomeCoinRef.current &&
                      i === appleCount - 1;
                    const baseR = CARE_REWARD_TOKEN_RADIUS;
                    const r = isCoin ? Math.round(baseR * 1.15) : baseR;
                    const pos = warehouseRewardTokenOffset({
                      kind: isCoin ? "coin" : "apple",
                      paired: true,
                      radius: r,
                      appleIndex: 0,
                      coinIndex: 0,
                    });
                    const capitalClear = isCoin ? 10 : -10;
                    return (
                      <motion.div
                        key={i}
                        role="button"
                        tabIndex={0}
                        aria-label={isCoin ? "Собрать монетку дохода" : "Собрать яблоко"}
                        className={`tree-apple tree-apple-pending warehouse-reward-drop${isCoin ? " tree-apple-coin" : ""}`}
                        whileTap={{ scale: 1.12 }}
                        onClick={() => handleAppleClick(i)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleAppleClick(i);
                          }
                        }}
                        initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{
                          opacity: 0,
                          scale: 0.2,
                          y: -56,
                          transition: { duration: 0.42, ease: "easeIn" },
                        }}
                        transition={{
                          duration: WAREHOUSE_REWARD_DROP_S,
                          ease: [0.22, 0.8, 0.36, 1],
                        }}
                        style={{
                          width: r * 2,
                          height: r * 2,
                          left: pos.left + capitalClear,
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
                  {...REWARD_CREDIT_FLOAT}
                >
                  <span className="growth-timer-leaf" aria-hidden="true">
                    <img
                      className="growth-mm-art"
                      src={creditGrowthArtUrl}
                      alt=""
                      draggable={false}
                    />
                  </span>
                  <span className="growth-mm-accrual-label growth-timer-time">
                    +{mmPopupAmount} мм
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>
        <IsoGridOverlay />
        <MountainDebugOverlay cameraX={fieldCameraX} cameraY={fieldCameraY} />
        </div>
        {/* Outside the camera scale: percentages stay on the green field. */}
        {excessCleaning && !metelkaPlayClosed ? (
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
              if (
                excessCancelHoldRef.current ||
                metelkaPlayerCloseRef.current
              ) {
                return;
              }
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
        ) : null}
        </div>
        <div className="field-hud" data-field-hud="true">
        {!metelkaPlayClosed ? (
          <ExcessCleaningTimer session={game.v2Excess?.session} />
        ) : null}
        {excessCleaning && !metelkaPlayClosed ? (
          <button
            type="button"
            className="juice-activity-close metelka-play-close"
            aria-label="Закрыть"
            data-excess-cleaning-close="true"
            onClick={() => {
              void handleCloseMetelka();
            }}
          />
        ) : null}
        {/* Account buttons: first tutorial step and the main game. */}
        {accountFormOpen && !tutorialDone ? (
          <div
            className="tutorial-settings-catch"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setAccountReset((n) => n + 1);
            }}
          />
        ) : null}
        <div className="field-account-host" data-field-settings="true" ref={settingsRef}>
          <SettingsWidget
            onClose={() => setAccountFormOpen(false)}
            onPanelChange={setAccountFormOpen}
            onOpenForm={() => {
              closeDebugPanel();
              if (!tutorialDone) return;
              closeObjectWindowForInterface();
              setShowDepositInfo(false);
              setShowFieldGuide(false);
              setShowXpHistory(false);
              setShowAchievements(false);
              setShowLevelModal(false);
            }}
            resetEpoch={accountReset}
            onOpenDailyReward={() => {
              closeDebugPanel();
              setAccountReset((n) => n + 1);
              setShowStreakWidget(true);
            }}
            dailyAvailable={visitRewardNotice}
            showDailyReward={tutorialDone}
          />
        </div>
        {/* Total capital — top-left. Level stays top-center. */}
        {tutorialDone ||
        tutorialShowLevelBadge ||
        tutorialShowAppleBadge ||
        (tutorialStep === "plant-sprout" && farmerSpeechIndex >= 1) ? (
          <div
            className={`field-capital-total${
              !tutorialDone && tutorialStep === "plant-sprout" && farmerSpeechIndex >= 1
                ? " field-capital-total--reveal"
                : ""
            }`}
            data-field-capital-total="true"
            aria-label={`Общий капитал ${formatFarmCapitalAmount(farmCapital.total)}`}
          >
            <img
              className="field-capital-total-art"
              src={capitalTotalBannerUrl}
              alt=""
              draggable={false}
            />
            <span className="field-caption-value">
              {formatFarmCapitalAmount(farmCapital.total)}
            </span>
            {tutorialHighlights.capitalPlaque ? (
              <span
                className="field-capital-total-hint"
                data-tutorial-capital-hint="true"
                aria-hidden="true"
              />
            ) : null}
          </div>
        ) : null}
        {/* Level HUD — top-center of the play field. */}
        <div className="field-level-badge-stack" data-field-level-badge-stack="true">
          {tutorialLevelHudVisible({
            tutorialDone,
            sessionReveal: tutorialShowLevelBadge || tutorialShowAppleBadge,
            playerXp: game.playerXP,
          }) ? (
            <LevelWidget
              level={game.playerLevel ?? 1}
              totalXP={game.playerXP ?? 0}
              xpGain={xpGainAmount}
              onClick={() => {
                closeDebugPanel();
                closeObjectWindowForInterface();
                closeInterfaceWindows();
                setShowLevelModal(true);
              }}
            >
          <AnimatePresence>
            {showXpPopup &&
              ((sessionScores != null && sessionScores.xp > 0) ||
                (xpFlashAmount != null && xpFlashAmount > 0)) && (
              <motion.div
                className="field-level-xp-popup topbar-reward-popup-xp"
                data-field-level-xp-popup="true"
                {...REWARD_CREDIT_FLOAT}
              >
                <span className="xp-popup-label reward-credit-xp-label">
                  <span
                    className="reward-credit-xp-icon"
                    data-xp-popup-star="true"
                    aria-hidden="true"
                    style={{
                      width: 14,
                      height: 14,
                      minWidth: 14,
                      flex: "0 0 14px",
                      backgroundImage: `url(${creditXpArtUrl})`,
                      backgroundSize: "contain",
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "center",
                    }}
                  />
                  +{(xpFlashAmount != null && xpFlashAmount > 0
                    ? xpFlashAmount
                    : sessionScores?.xp ?? 0)} оп
                </span>
              </motion.div>
            )}
          </AnimatePresence>
            </LevelWidget>
          ) : (
            <div
              className="lvl-badge-slot"
              data-level-badge-slot="true"
              aria-hidden="true"
            />
          )}
        </div>
        <div className="field-level-host" data-field-level-host="true">
          {tutorialDone || tutorialLeave ? (
            <>
              <HudIconButton
                className={`field-level-history-btn${
                  tutorialLeave ? " field-hud-reveal" : ""
                }`}
                artUrl={hudScrollArtUrl}
                data-field-history-btn="true"
                aria-label="История начислений"
                title="История начислений"
                notice={historyNotif}
                onClick={() => {
                  closeDebugPanel();
                  closeObjectWindowForInterface();
                  closeInterfaceWindows();
                  setShowDepositInfo(true);
                  setHistoryNotif(false);
                }}
              />
              <HudIconButton
                className={`field-level-rating-btn${
                  tutorialLeave ? " field-hud-reveal" : ""
                }`}
                artUrl={hudTrophyArtUrl}
                data-field-rating-btn="true"
                aria-label="Рейтинг"
                title="Рейтинг"
                onClick={() => {
                  closeDebugPanel();
                  closeObjectWindowForInterface();
                  closeInterfaceWindows();
                  setShowXpHistory(true);
                }}
              />
              <HudIconButton
                className={`field-level-achievements-btn${
                  tutorialLeave ? " field-hud-reveal" : ""
                }`}
                artUrl={hudMedalArtUrl}
                data-field-achievements-btn="true"
                aria-label="Достижения"
                title="Достижения"
                notice={hasPendingAchievements}
                onClick={() => {
                  closeDebugPanel();
                  closeObjectWindowForInterface();
                  closeInterfaceWindows();
                  setShowAchievements(true);
                }}
              />
              <HudIconButton
                className={`field-level-guide-btn${
                  tutorialLeave ? " field-hud-reveal" : ""
                }`}
                artUrl={hudBookArtUrl}
                data-field-guide-btn="true"
                aria-label="Справочник"
                title="Справочник"
                onClick={() => {
                  closeDebugPanel();
                  closeObjectWindowForInterface();
                  closeInterfaceWindows();
                  setShowFieldGuide(true);
                }}
              />
            </>
          ) : null}
        </div>
        {/*
          Sky row: flask → energy cells → activity (chest only in tutorial).
          Hidden until the sprout is planted.
        */}
        {useV3RootsUi &&
        (sproutPlanted || viewMode === "vault" || tutorialWarehouseOpen) && (
          <div
            className="v3-sky-row"
            data-v3-sky-row="true"
            data-v3-sky-chrome={skyChromeAccent}
            data-v3-sky-hud-closed={skyHudClosed ? "true" : "false"}
            data-v3-sky-vault={viewMode === "vault" ? "true" : "false"}
            data-v3-sky-no-chest={showSkyChest ? "false" : "true"}
            style={
              {
                "--v3-flask-capital": flaskChrome,
                "--v3-flask-rim": flaskChrome,
                "--v3-flask-ink": flaskChrome,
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
            animate={
              skyHiddenInstant && skyHudClosed
                ? { opacity: 0, scale: 0.96, clipPath: "none" }
                : skyHudCloseAnimate(skyHudClosed)
            }
            transition={
              (skyHiddenInstant && skyHudClosed) || suppressCareSky
                ? { duration: 0 }
                : SKY_HUD_CLOSE_TRANSITION
            }
            style={{
              pointerEvents: skyHudClosed ? "none" : undefined,
              ...(skyHiddenInstant && skyHudClosed
                ? { opacity: 0, visibility: "hidden" as const }
                : {}),
            }}
            data-debug-sky-cut={
              skyHiddenInstant && skyHudClosed ? "true" : "false"
            }
          >
          {viewMode !== "vault" && !suppressCareSky ? <SkyEconomyCloud /> : null}
          {showDvorishcheWindow ? (
            <DvorishcheWindow
              onClose={() => {
                if (excessCleaning) {
                  void handleCloseMetelka();
                  return;
                }
                if (!tutorialDone && tutorialStep === "plant-sprout") {
                  setSuppressCareSky(true);
                  setFieldMode("care");
                  setSkyHudClosed(true);
                  return;
                }
                setSkyHudClosed(true);
              }}
              excess={game.v2Excess}
              reserveSeconds={metelkaReserveSeconds}
              stagedCellSeconds={debugStagedCellSeconds}
              accumulatedSeconds={
                excessCleaning ? 0 : metelkaDisplaySeconds
              }
              elapsedMs={excessLiveElapsedMs}
              transferring={excessTransferring}
              holdSeconds={excessTransferHoldSeconds}
              transferEnabled={
                (tutorialYardCellSeconds != null &&
                  tutorialYardCellSeconds >= 1) ||
                canTransferDvorishcheExcess({
                  remainingSeconds: yardUncollectedSeconds,
                  cleaning: excessCleaning,
                  busy: actionLoading,
                })
              }
              onCollectCell={(seconds) =>
                transferDvorishcheExcessToMetelka(seconds)
              }
              cleaning={excessCleaning}
              activateDisabled={
                actionLoading || (!tutorialDone && !tutorialYardAccel)
              }
              tutorialBoost={
                tutorialYardAccel && tutorialYardCellSeconds == null
                  ? "ready"
                  : null
              }
              onTutorialBoost={() => {
                tutorialYardCellSecondsRef.current = 25;
                setTutorialYardCellSeconds(25);
                saveTutorialYardCellSeconds(25);
              }}
              tutorialCellSeconds={tutorialYardCellSeconds}
              highlightEnergy={tutorialHighlights.energyGuide === "yard"}
              highlightActivate={tutorialHighlights.yardActivate}
              onActivate={() => {
                void handleStartMetelka();
              }}
              result={
                excessResultPending ? game.v2Excess?.result ?? null : null
              }
              resultBusy={excessAckBusy}
              onResultContinue={() => void handleAcknowledgeExcessResult()}
            />
          ) : null}
          {showFactoryWindow ? (
            <FactoryWindow
              title={skyObjectTitle ?? "Завод I"}
              investedLabel={formatFarmCapitalAmount(farmCapital.juice)}
              investedAmount={farmCapital.juice}
              cycleDurationDeltaSeconds={
                game.v3Roots?.cycleDurationDeltas?.juice ?? null
              }
              onClose={() => {
                if (!tutorialDone && tutorialStep === "plant-sprout") {
                  setSuppressCareSky(true);
                  setFieldMode("care");
                  setSkyHudClosed(true);
                  return;
                }
                setSkyHudClosed(true);
              }}
              rootSeconds={factoryRootSeconds}
              reserveSeconds={waterReserveSeconds}
              tutorialCycle={!tutorialDone && factoryBuildStep}
              tutorialBoost={tutorialFactoryAccel ? "ready" : null}
              onTutorialBoost={handleTutorialFactoryBoost}
              juiceProgress={displayedJuiceProgress}
              progressGain={juiceProgressGain}
              juicePulse={juiceProgressPulse}
              juiceGain={juiceGainPopup}
              juiceRewardLines={juiceRewardLines}
              rewards={renderFactoryRewardTokens()}
              warehouseApples={warehouse.apples}
              loadedApples={factory.loadedApples}
              maxLoad={factory.maxLoad}
              cellCapacity={factory.cellCapacity}
              cells={factory.cells}
              chargeReveal={factoryChargeReveal}
              fillDisabled={factoryFillDisabled}
              onFill={() => {
                void handleFillFactory();
              }}
              onCollectCell={handleCollectFactoryEnergyCell}
              activateDisabled={factoryActivate.disabled}
              activateAction={factoryActivate.action}
              activateHint={factoryActivate.hint}
              warehouseFull={warehouseFull}
              highlightEnergy={tutorialHighlights.energyGuide === "factory"}
              highlightCharge={tutorialHighlights.factoryCharge}
              highlightActivate={tutorialHighlights.factoryActivate}
              onActivate={() => {
                if (factoryActivate.action === "acknowledge") {
                  void acknowledgeV3CareActivityOnce("water");
                  return;
                }
                void handleStartV3CareActivity("water");
              }}
            />
          ) : null}
          {showAppleWindow ? (
            <AppleTreeWindow
              title={skyObjectTitle ?? "Яблоня I"}
              investedLabel={formatFarmCapitalAmount(farmCapital.tree)}
              investedAmount={farmCapital.tree}
              cycleDurationDeltaSeconds={
                game.v3Roots?.cycleDurationDeltas?.tree ?? null
              }
              rewards={renderAppleWindowRewardTokens()}
              onClose={() => setSkyHudClosed(true)}
              rootSeconds={sunRootSeconds}
              reserveSeconds={sunReserveSeconds}
              appleProgress={appleProgress}
              progressGain={appleProgressGain}
              applePulse={appleProgressPulse}
              tutorialCycle={tutorialTreeBuilt}
              tutorialBoost={tutorialAppleAccel ? "ready" : null}
              onTutorialBoost={handleTutorialAppleBoost}
              onCollectCell={handleCollectAppleEnergyCell}
              activateDisabled={appleActivate.disabled}
              activateAction={appleActivate.action}
              activateHint={appleActivate.hint}
              warehouseFull={warehouseFull}
              highlightEnergy={tutorialHighlights.energyGuide === "apple"}
              highlightActivate={tutorialHighlights.appleActivate}
              onActivate={() => {
                if (appleActivate.action === "acknowledge") {
                  void acknowledgeV3CareActivityOnce("sun");
                  return;
                }
                void handleStartV3CareActivity("sun");
              }}
            />
          ) : null}
          {viewMode === "warehouse" && !suppressCareSky ? (
            <WarehouseWindow
              title={skyObjectTitle ?? "Склад I"}
              rewards={renderWarehouseRewardTokens()}
              investedLabel={formatFarmCapitalAmount(farmCapital.storage)}
              investedAmount={farmCapital.storage}
              cycleDurationDeltaSeconds={
                game.v3Roots?.cycleDurationDeltas?.storage ?? null
              }
              stockOpen={warehouseStockOpen}
              onShowEnergy={() => {
                clearWarehouseCapacityGain();
                setWarehouseStockOpen(false);
              }}
              onShowResources={() => setWarehouseStockOpen(true)}
              onClose={() => {
                if (!tutorialDone && tutorialStep === "plant-sprout") {
                  setSuppressCareSky(true);
                  setWarehouseStockOpen(false);
                  clearWarehouseCapacityGain();
                  setFieldMode("care");
                  setSkyHudClosed(true);
                  return;
                }
                setSkyHudClosed(true);
              }}
              tourBeat={warehouseTourBeat}
              tutorialStock={!tutorialDone}
              revealApples={tutorialTreeBuilt}
              revealJuice={factoryBuildStep}
              warehouse={warehouse}
              warehouseBusy={warehouseBusy}
              onUseGear={() => {
                void handleUseWarehouseGear();
              }}
              rootSeconds={fertilizerRootSeconds}
              reserveSeconds={fertilizerReserveSeconds}
              tutorialBoost={
                warehouseRocketUsed
                  ? "used"
                  : tutorialWarehouseAccel
                    ? "ready"
                    : null
              }
              onTutorialBoost={handleTutorialWarehouseBoost}
              onCollectCell={handleCollectWarehouseEnergyCell}
              gearProgressPercent={displayedGearProgress}
              progressGain={gearProgressGain}
              gearPulse={gearProgressPulse}
              capacityGain={warehouseCapacityGain}
              activateDisabled={warehouseActivate.disabled}
              activateAction={warehouseActivate.action}
              activateHint={warehouseActivate.hint}
              highlightEnergy={tutorialHighlights.energyGuide === "warehouse"}
              highlightActivate={tutorialHighlights.warehouseActivate}
              onActivate={() => {
                if (warehouseActivate.action === "acknowledge") {
                  void acknowledgeV3CareActivityOnce("fertilizer");
                  return;
                }
                void handleStartV3CareActivity("fertilizer");
              }}
            />
          ) : null}
          {skyObjectTitle && !suppressCareSky ? (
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
                    {formatFactoryCharge(factory.loadedApples)}/{factory.maxLoad}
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
                    tutorialStock={!tutorialDone}
                    revealApples={tutorialTreeBuilt}
                    revealJuice={factoryBuildStep}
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
                  stagedCellSeconds={debugStagedCellSeconds}
                  holdSeconds={excessTransferHoldSeconds}
                  transferring={excessTransferring}
                  elapsedMs={excessLiveElapsedMs}
                  transferEnabled={canTransferDvorishcheExcess({
                    remainingSeconds: yardUncollectedSeconds,
                    transferring: excessTransferring,
                    cleaning: excessCleaning,
                    busy: actionLoading,
                  })}
                  onTransfer={transferDvorishcheExcessToMetelka}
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
                  tutorialDone &&
                  game.v3Roots?.metelkaCycle?.transferLocked !== true &&
                  !excessCleaning
                }
                tutorialHighlightRoot={null}
                onTransferred={(v3Roots, meta) => {
                  const local = stateRef.current.game.v3Roots;
                  const nextRoots =
                    !tutorialDone && useV3 && local
                      ? mergeTutorialRootsPreserveFill(local, v3Roots)
                      : v3Roots;
                  const nextState = applyEconomyV3RootsToState(
                    stateRef.current,
                    nextRoots,
                  );
                  if (nextState === stateRef.current) return;
                  const withExcess =
                    meta?.excess == null
                      ? nextState
                      : {
                          ...nextState,
                          game: {
                            ...nextState.game,
                            v2Excess: normalizeV2Excess(
                              meta.excess != null &&
                                typeof meta.excess === "object"
                                ? (meta.excess as EconomyV2ExcessState)
                                : null,
                            ),
                          },
                        };
                  commitState(withExcess);
                  // ordinaryFull / shared-pool max may flip excess; refresh SoT.
                  // Skip during tutorial — a stale poll must not snap 10s siblings to 5s.
                  if (
                    tutorialDone &&
                    shouldRefreshV3ExcessAfterTransfer(v3Roots, farmCapital)
                  ) {
                    void syncRootsFromServer();
                  }
                }}
              />
              )}
            </div>
            {viewMode !== "vault" && !suppressCareSky ? (
            <>
            <div
              ref={capitalFlaskHostRef}
              className={`v3-capital-flask-host${
                flaskGrey ? " v3-capital-flask-host--metelka-frozen" : ""
              }${
                !flaskGrey && (Number(viewCapital) || 0) <= 0
                  ? " v3-capital-flask-host--no-capital"
                  : ""
              }${showIncomePopup ? " v3-capital-flask-host--income-flash" : ""}`}
              data-v3-capital-flask-host="true"
              data-capital-metelka-frozen={flaskGrey ? "true" : undefined}
              data-flask-no-capital={
                !flaskGrey && (Number(viewCapital) || 0) <= 0
                  ? "true"
                  : undefined
              }
              data-income-flash={showIncomePopup ? "true" : undefined}
            >
              <CapitalChestUnderRoots
                part="flask"
                capital={viewCapital}
              >
                <V3RootWaitTimer
                  v3Roots={game.v3Roots}
                  capital={viewCapital}
                  objectKind={viewActivityKind ?? null}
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
                  onRefreshState={syncRootsFromServer}
                />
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
              <AnimatePresence key={rewardCreditEpoch}>
                {juiceGainPopup > 0 &&
                juiceRewardLines.length > 0 &&
                !skyHudClosed &&
                rewardCreditKind === "juice" ? (
                  <motion.div
                    key={`factory-juice-gain-${juiceGainPopup}`}
                    className="apple-basket-popup v3-sky-warehouse-gear-gain reward-credit-plain reward-credit-plain--juice"
                    data-v3-sky-factory-juice-gain="true"
                    initial={REWARD_CREDIT_FLOAT.initial}
                    animate={REWARD_CREDIT_FLOAT.animate}
                    exit={REWARD_CREDIT_FLOAT.exit}
                    transition={REWARD_CREDIT_FLOAT.transition}
                  >
                    <span className="apple-popup-label reward-credit-gear-label">
                      <img
                        className="reward-credit-juice-icon"
                        src={factoryJuiceCreditArtUrl}
                        alt=""
                        draggable={false}
                      />
                      <span className="warehouse-resource-credit">
                        {juiceRewardLines.map((line) => (
                          <span key={line}>{line}</span>
                        ))}
                      </span>
                    </span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </span>
          </div>
          {tutorialDone && viewMode !== "vault" && viewMode !== "warehouse" && !suppressCareSky && (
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
        {tutorialGearBrief ? (
          <div className="tutorial-gear-briefing-shield" aria-hidden="true" />
        ) : null}
        {(!tutorialDone || tutorialLeave) &&
        tutorialStep === "plant-sprout" &&
        !tutorialSpeechCovered &&
        factorySpeechIndex < V3_TUTORIAL_FACTORY.length &&
        !stage9SpeechClosed &&
        (warehouseTourPhase !== "done" || tutorialTreeBuilt) ? (
          <div
            className={`tutorial-farmer-frame${
              tutorialLeave
                ? " tutorial-farmer-frame--leave"
                : tutorialActivityCover
                  ? " tutorial-farmer-frame--held"
                  : ""
            }`}
            aria-hidden="true"
          >
            <img
              className="tutorial-farmer"
              src={tutorialFarmerUrl}
              alt=""
              draggable={false}
              data-tutorial-farmer="true"
            />
          </div>
        ) : null}

        {/* Tutorial step overlay — shown between minigames / root steps */}
        {(!tutorialDone || tutorialLeave) && (() => {
          // Hide the card only while the sprout rise is playing, not on every reload.
          const hideForPlantReveal =
            tutorialStep === "plant-sprout" && sproutPlanted &&
            plantRevealHoldRef.current;
          const v3Cfg =
            tutorialStep === "plant-sprout"
              ? v3TutorialOverlayConfig(tutorialStep, {
                  farmerSpeechIndex,
                })
              : null;
          if (tutorialSpeechCovered) return null;
          const tourCfg =
            warehouseTourPhase === "ready" && !tutorialSpeechCovered
              ? V3_TUTORIAL_WAREHOUSE_TOUR[warehouseTourIndex] ?? null
              : null;
          const redistributeCfg =
            warehouseTourPhase === "redistribute" && !tutorialSpeechCovered
              ? V3_TUTORIAL_VAULT_REDISTRIBUTE[redistributeSpeechIndex] ?? null
              : null;
          const yardCfg =
            dvorishcheSpeechIndex >= 0 &&
            dvorishcheSpeechIndex < V3_TUTORIAL_DVORISHCHE.length &&
            tutorialTreeBuilt &&
            warehouseTourPhase === "done" &&
            !tutorialSpeechCovered
              ? V3_TUTORIAL_DVORISHCHE[dvorishcheSpeechIndex] ?? null
              : null;
          const factoryCfg =
            dvorishcheSpeechIndex < 0 &&
            factorySpeechIndex >= 0 &&
            factorySpeechIndex < V3_TUTORIAL_FACTORY.length &&
            !stage9SpeechClosed &&
            tutorialTreeBuilt &&
            warehouseTourPhase === "done" &&
            !tutorialSpeechCovered
              ? V3_TUTORIAL_FACTORY[factorySpeechIndex] ?? null
              : null;
          const appleCfg =
            factoryCfg == null &&
            factorySpeechIndex < 0 &&
            tutorialTreeBuilt &&
            warehouseTourPhase === "done" &&
            !tutorialSpeechCovered
              ? V3_TUTORIAL_APPLE_TREE[appleSpeechIndex] ?? null
              : null;
          const cfg = tourCfg
            ? tourCfg
            : redistributeCfg
              ? redistributeCfg
              : yardCfg
                ? yardCfg
                : factoryCfg
                ? factoryCfg
                : appleCfg
                ? appleCfg
                : hideForPlantReveal ||
                tutorialSpeechCovered ||
                warehouseTourPhase !== "idle"
                ? null
                : v3Cfg;
          const navSnap = tutorialNavSnap();
          const navSpeech = tutorialSpeechNumber(navSnap);
          const navForwardLocked = tutorialForwardLocked(
            navSnap,
            autoSkipSpeechRef.current === navSpeech,
          );
          const yardForwardLocked =
            dvorishcheSpeechIndex === 0
              ? !dvorishcheBuildStep ||
                tutorialBuild?.id === "dvorishche" ||
                showApples ||
                showFactoryJuiceToken ||
                (game.pendingBaseReward ?? 0) > 0 ||
                (game.pendingBonusReward ?? 0) > 0
              : dvorishcheSpeechIndex === V3_TUTORIAL_YARD_ACTION_INDEX ||
                (dvorishcheSpeechIndex === V3_TUTORIAL_FARM_COMPLETE_INDEX &&
                  (isMetelkaPendingClaimable(game.metelkaPendingReward) ||
                    metelkaClaimBusy));
          const factoryForwardLocked =
            dvorishcheSpeechIndex < 0 &&
            factorySpeechIndex > 0 &&
            factorySpeechIndex >= V3_TUTORIAL_FACTORY.length - 1;
          const overlayKey = cfg ? "plant-sprout-farmer" : "none";
          return (
            <AnimatePresence mode="wait">
            {cfg ? (
            <motion.div
              key={overlayKey}
              className={`tutorial-intro-overlay${
                tutorialStep === "plant-sprout"
                  ? " tutorial-intro-overlay--beside-farmer"
                  : ""
              }${
                tutorialLeave
                  ? " tutorial-intro-overlay--leave"
                  : tutorialActivityCover
                    ? " tutorial-intro-overlay--held"
                    : ""
              }`}
              initial={TUTORIAL_OVERLAY_INITIAL}
              animate={tutorialLeave ? { opacity: 0 } : TUTORIAL_OVERLAY_ANIMATE}
              exit={TUTORIAL_OVERLAY_EXIT}
              transition={
                tutorialLeave
                  ? { duration: TUTORIAL_FAREWELL_MS / 1000, ease: "easeInOut" }
                  : TUTORIAL_OVERLAY_TRANSITION
              }
            >
              <div className="tutorial-intro-speech">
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
                {tutorialStep === "plant-sprout" ? (
                  <div className="tutorial-farmer-cloud-sizer" aria-hidden="true">
                    <p className="tutorial-intro-text">{V3_TUTORIAL_FARMER_SPEECH[1].text}</p>
                  </div>
                ) : null}
                {tutorialStep === "plant-sprout" ? (
                  <div className="tutorial-farmer-cloud-face">
                    <p className="tutorial-intro-text">{cfg.text}</p>
                    {cfg.hint ? (
                      <span className="tutorial-intro-hint">{cfg.hint}</span>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <p className="tutorial-intro-text">{cfg.text}</p>
                    {cfg.hint ? (
                      <span className="tutorial-intro-hint">{cfg.hint}</span>
                    ) : null}
                  </>
                )}
                {tutorialStep === "plant-sprout" ? (
                  <div className="tutorial-farmer-nav">
                    <button
                      type="button"
                      className="tutorial-farmer-next tutorial-farmer-prev"
                      aria-label="Предыдущее сообщение"
                      disabled={
                        !tutorialBackAllowed(navSnap) ||
                        dvorishcheSpeechIndex === 0 ||
                        dvorishcheSpeechIndex === V3_TUTORIAL_FARM_COMPLETE_INDEX ||
                        factorySpeechIndex === 0 ||
                        tutorialGearBrief ||
                        tutorialGearReward ||
                        (warehouseTourPhase !== "ready" &&
                          warehouseTourPhase !== "redistribute" &&
                          warehouseTourPhase !== "done" &&
                          (farmerSpeechIndex <= 0 || vaultPlaced))
                      }
                      onClick={() => {
                        if (!tutorialBackAllowed(navSnap)) return;
                        setNavHoldSpeech(navSpeech - 1);
                        if (
                          dvorishcheSpeechIndex === V3_TUTORIAL_FARM_COMPLETE_INDEX
                        ) {
                          return;
                        }
                        if (dvorishcheSpeechIndex > 0) {
                          setDvorishcheSpeechIndex((index) => index - 1);
                          return;
                        }
                        if (dvorishcheSpeechIndex === 0) return;
                        if (
                          factorySpeechIndex > 0 &&
                          factorySpeechIndex < V3_TUTORIAL_FACTORY.length
                        ) {
                          setStage9SpeechClosed(false);
                          setFactorySpeechIndex((index) => index - 1);
                          return;
                        }
                        if (factorySpeechIndex === 0) return;
                        if (warehouseTourPhase === "done" && tutorialTreeBuilt) {
                          if (appleSpeechIndex > 0) {
                            setAppleSpeechIndex((index) => index - 1);
                            return;
                          }
                          setWarehouseTourPhase("redistribute");
                          setRedistributeSpeechIndex(V3_TUTORIAL_GEAR_REWARD_INDEX);
                          return;
                        }
                        if (warehouseTourPhase === "redistribute") {
                          if (redistributeSpeechIndex > 0) {
                            setRedistributeSpeechIndex((index) => index - 1);
                            return;
                          }
                          setWarehouseTourPhase("ready");
                          setWarehouseTourIndex(
                            V3_TUTORIAL_WAREHOUSE_TOUR.length - 1,
                          );
                          enterFieldMode("warehouse");
                          return;
                        }
                        if (warehouseTourPhase === "ready") {
                          if (warehouseTourIndex > 0) {
                            setWarehouseTourIndex((index) => index - 1);
                            return;
                          }
                          setWarehouseTourPhase("idle");
                          setWarehouseTourIndex(0);
                          return;
                        }
                        if (vaultPlaced) return;
                        setFarmerSpeechIndex((index) => Math.max(index - 1, 0));
                      }}
                    />
                    <button
                      type="button"
                      className={`tutorial-farmer-next${
                        yardForwardLocked ||
                        factoryForwardLocked ||
                        (factorySpeechIndex === 1 && !stage9FactoryFunded) ||
                        (factorySpeechIndex === 0 &&
                          (!factoryBuildStep || tutorialBuild?.id === "factory")) ||
                        (showApples &&
                          warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          appleSpeechIndex === 2 &&
                          !factoryBuildStep) ||
                        (warehouseTourPhase === "redistribute" &&
                          redistributeSpeechIndex ===
                            V3_TUTORIAL_GEAR_REWARD_INDEX &&
                          (!sproutPlanted || tutorialBuild?.id === "tree")) ||
                        (warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          appleSpeechIndex <= 0 &&
                          !(stage8TransferArmed && stage8CapitalMoved)) ||
                        (warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          appleSpeechIndex === 1 &&
                          !stage8TreeOpened)
                          ? " tutorial-farmer-next--wait"
                          : ""
                      }`}
                      aria-label="Следующее сообщение"
                      disabled={
                        navForwardLocked ||
                        yardForwardLocked ||
                        factoryForwardLocked ||
                        (factorySpeechIndex === 1 && !stage9FactoryFunded) ||
                        (factorySpeechIndex === 0 &&
                          (!factoryBuildStep || tutorialBuild?.id === "factory")) ||
                        (showApples &&
                          warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          appleSpeechIndex === 2 &&
                          !factoryBuildStep) ||
                        (warehouseTourPhase === "redistribute" &&
                          redistributeSpeechIndex ===
                            V3_TUTORIAL_GEAR_REWARD_INDEX &&
                          (!sproutPlanted || tutorialBuild?.id === "tree")) ||
                        (warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          appleSpeechIndex <= 0 &&
                          !(stage8TransferArmed && stage8CapitalMoved)) ||
                        (warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          appleSpeechIndex === 1 &&
                          !stage8TreeOpened) ||
                        (warehouseTourPhase === "done" &&
                          tutorialTreeBuilt &&
                          factorySpeechIndex < 0 &&
                          appleSpeechIndex >= V3_TUTORIAL_APPLE_TREE.length - 1) ||
                        (warehouseTourPhase === "redistribute" &&
                          redistributeSpeechIndex <= 0 &&
                          !stage7CapitalMoved) ||
                        (warehouseTourPhase !== "ready" &&
                          warehouseTourPhase !== "redistribute" &&
                          ((farmerSpeechIndex === 2 &&
                            (!vaultPlaced || tutorialBuild?.id === "vault")) ||
                            (farmerSpeechIndex === 3 && !stage4VaultClosed) ||
                            (farmerSpeechIndex >=
                              V3_TUTORIAL_FARMER_SPEECH.length - 1 &&
                              (!warehousePlaced ||
                                tutorialBuild?.id === "warehouse"))))
                      }
                      onClick={() => {
                        if (navForwardLocked) return;
                        setNavHoldSpeech(null);
                        const manual = tutorialManualForward(
                          navSnap,
                          autoSkipSpeechRef.current === navSpeech,
                        );
                        if (manual && manual.kind !== "start-gears" && manual.kind !== "finish") {
                          const next = tutorialSnapshotAfter(navSnap, manual);
                          autoSkipSpeechRef.current = tutorialActionReady(next)
                            ? tutorialSpeechNumber(next)
                            : null;
                        } else {
                          autoSkipSpeechRef.current = null;
                        }
                        if (dvorishcheSpeechIndex >= 0) {
                          if (yardForwardLocked) return;
                          if (dvorishcheSpeechIndex === 0) {
                            if (!dvorishcheBuildStep) return;
                            if (tutorialBuild?.id === "dvorishche") return;
                            setDvorishcheSpeechIndex(1);
                            return;
                          }
                          if (
                            dvorishcheSpeechIndex ===
                            V3_TUTORIAL_FARM_COMPLETE_INDEX
                          ) {
                            void finishV3FarmTutorial();
                            return;
                          }
                          setDvorishcheSpeechIndex((index) =>
                            Math.min(index + 1, V3_TUTORIAL_DVORISHCHE.length - 1),
                          );
                          return;
                        }
                        if (factoryForwardLocked) return;
                        if (
                          factorySpeechIndex >= 0 &&
                          warehouseTourPhase === "done" &&
                          tutorialTreeBuilt
                        ) {
                          if (factorySpeechIndex === 0) {
                            if (!factoryBuildStep) return;
                            if (tutorialBuild?.id === "factory") return;
                            setStage9SpeechClosed(false);
                            setFactorySpeechIndex(1);
                            return;
                          }
                          if (factorySpeechIndex === 1) {
                            if (!stage9FactoryFunded) return;
                            setStage9SpeechClosed(false);
                            setFactorySpeechIndex(2);
                            return;
                          }
                          return;
                        }
                        if (warehouseTourPhase === "done" && tutorialTreeBuilt) {
                          if (appleSpeechIndex <= 0) {
                            if (!(stage8TransferArmed && stage8CapitalMoved)) return;
                            setAppleSpeechIndex(1);
                            return;
                          }
                          if (appleSpeechIndex === 1 && !stage8TreeOpened) return;
                          if (appleSpeechIndex < V3_TUTORIAL_APPLE_TREE.length - 1) {
                            setAppleSpeechIndex((index) => index + 1);
                          }
                          return;
                        }
                        if (warehouseTourPhase === "redistribute") {
                          if (redistributeSpeechIndex <= 0) {
                            if (!stage7CapitalMoved) return;
                            setRedistributeSpeechIndex(1);
                            return;
                          }
                          if (redistributeSpeechIndex === 1) {
                            setRedistributeSpeechIndex(
                              V3_TUTORIAL_ROCKET_SPEECH_INDEX,
                            );
                            return;
                          }
                          if (
                            redistributeSpeechIndex ===
                            V3_TUTORIAL_ROCKET_SPEECH_INDEX
                          ) {
                            return;
                          }
                          if (
                            redistributeSpeechIndex ===
                            V3_TUTORIAL_GEAR_BRIEF_INDEX
                          ) {
                            void handleStartV3CareActivity("fertilizer");
                            return;
                          }
                          if (
                            tutorialBuild?.id === "tree" &&
                            redistributeSpeechIndex === V3_TUTORIAL_GEAR_REWARD_INDEX
                          ) {
                            return;
                          }
                          if (
                            redistributeSpeechIndex ===
                            V3_TUTORIAL_GEAR_REWARD_INDEX
                          ) {
                            if (!sproutPlanted) return;
                            setWarehouseTourPhase("done");
                            return;
                          }
                          return;
                        }
                        if (warehouseTourPhase === "ready") {
                          if (warehouseTourIndex >= V3_TUTORIAL_WAREHOUSE_TOUR.length - 1) {
                            setWarehouseTourPhase("redistribute");
                            setRedistributeSpeechIndex(0);
                            setSuppressCareSky(true);
                            setWarehouseStockOpen(false);
                            clearWarehouseCapacityGain();
                            setFieldMode("care");
                            setSkyHudClosed(true);
                            return;
                          }
                          setWarehouseTourIndex((index) => index + 1);
                          return;
                        }
                        if (
                          farmerSpeechIndex === 2 &&
                          (!vaultPlaced || tutorialBuild?.id === "vault")
                        ) {
                          return;
                        }
                        if (farmerSpeechIndex === 3 && !stage4VaultClosed) return;
                        if (
                          farmerSpeechIndex >= V3_TUTORIAL_FARMER_SPEECH.length - 1 &&
                          (!warehousePlaced || tutorialBuild?.id === "warehouse")
                        ) {
                          return;
                        }
                        if (
                          farmerSpeechIndex >= V3_TUTORIAL_FARMER_SPEECH.length - 1 &&
                          warehouseTourPhase === "idle" &&
                          warehousePlaced
                        ) {
                          setWarehouseTourPhase("ready");
                          setWarehouseTourIndex(0);
                          return;
                        }
                        setFarmerSpeechIndex((index) =>
                          Math.min(index + 1, V3_TUTORIAL_FARMER_SPEECH.length - 1),
                        );
                      }}
                    />
                  </div>
                ) : null}
              </motion.div>
              </div>
            </motion.div>
            ) : null}
            </AnimatePresence>
          );
        })()}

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
        {/* Activity buttons live in the object cloud. No left-hand column. */}
        {useV3RootsUi && (sproutPlanted || viewMode === "vault") ? (
        <SessionActionsPortal
          target={skyActionsSlotEl}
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
              unbuiltSlots={
                !tutorialDone &&
                tutorialStep === "plant-sprout" &&
                farmerSpeechIndex >= 2
              }
              builtSlots={
                warehousePlaced || tutorialTreeBuilt || factoryBuildStep
                  ? [
                      ...(warehousePlaced ? (["storage"] as const) : []),
                      ...(tutorialTreeBuilt ? (["tree"] as const) : []),
                      ...(factoryBuildStep ? (["juice"] as const) : []),
                    ]
                  : undefined
              }
              showSliderHint={
                !tutorialDone &&
                tutorialStep === "plant-sprout" &&
                ((warehouseTourPhase === "redistribute" &&
                  redistributeSpeechIndex === 0 &&
                  !stage7CapitalMoved) ||
                  (warehouseTourPhase === "done" &&
                    tutorialTreeBuilt &&
                    appleSpeechIndex === 0 &&
                    !stage8CapitalMoved) ||
                  (warehouseTourPhase === "done" &&
                    factoryBuildStep &&
                    factorySpeechIndex === 1 &&
                    !stage9FactoryFunded))
              }
              treeTransfer={
                !tutorialDone &&
                tutorialStep === "plant-sprout" &&
                warehouseTourPhase === "done" &&
                tutorialTreeBuilt &&
                appleSpeechIndex === 0
              }
              juiceTransfer={
                !tutorialDone &&
                tutorialStep === "plant-sprout" &&
                factoryBuildStep
              }
              initialSelected={
                !tutorialDone &&
                tutorialStep === "plant-sprout" &&
                factoryBuildStep &&
                factorySpeechIndex === 1
                  ? "juice"
                  : !tutorialDone &&
                      tutorialStep === "plant-sprout" &&
                      warehouseTourPhase === "done" &&
                      tutorialTreeBuilt &&
                      appleSpeechIndex === 0
                    ? "tree"
                    : !tutorialDone &&
                        tutorialStep === "plant-sprout" &&
                        warehouseTourPhase === "redistribute" &&
                        redistributeSpeechIndex === 0
                      ? "storage"
                      : "safe"
              }
              focusObject={tutorialHighlights.vaultCell}
              highlightClose={tutorialHighlights.vaultClose}
              onClose={() => {
                if (!canExitVault(excessCleaning)) return;
                setSuppressCareSky(true);
                setWarehouseStockOpen(false);
                clearWarehouseCapacityGain();
                setFieldMode("care");
                setSkyHudClosed(true);
              }}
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
          tutorialCompleteStep: false,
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
                metelkaShovelPending={false}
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
                    tutorialDone
                      ? v3ShovelKind
                        ? v3ShovelKind
                        : !areAllV3CareActivitiesCompleted(v3Completed)
                          ? tutorialRecommendedV3Activity(v3Completed)
                          : null
                      : null;
                  const tutorialActiveBtn = useV3 ? v3RecommendBtn : null;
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
                      factoryLoadedApples: factory.loadedApples,
                      factoryStage: factory.stage,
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
                          completedFlag,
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
        <AnimatePresence key={rewardCreditEpoch}>
          {showApplePopup &&
          applePopupCount > 0 &&
          applePopupAnchor &&
          rewardCreditKind === "apple" ? (
            <motion.div
              key={`tree-apple-credit-${applePopupCount}`}
              className="apple-basket-popup-slot apple-credit-popup-slot"
              data-tree-apple-credit="true"
              aria-hidden={!showApplePopup}
              style={
                {
                  ["--income-popup-x" as string]: `${applePopupAnchor.x}px`,
                  ["--income-popup-y" as string]: `${applePopupAnchor.y}px`,
                } as CSSProperties
              }
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <div
                className="apple-basket-popup"
                data-apple-basket-popup="true"
              >
                <span className="apple-popup-icon" aria-hidden="true">
                  <img
                    className="apple-popup-art"
                    src={creditAppleArtUrl}
                    alt=""
                    draggable={false}
                  />
                </span>
                <span className="apple-popup-label warehouse-resource-credit">
                  {(appleRewardLines.length > 0
                    ? appleRewardLines
                    : [`+${applePopupCount}`]
                  ).map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </span>
              </div>
            </motion.div>
          ) : null}
          {showIncomePopup && rewardCreditKind === "coin" &&
            (() => {
              const plainRewardCoin =
                incomePopupTone !== "stone" &&
                Boolean(incomePopupAnchor?.above);
              const coinMark = (
                <span
                  className="reward-credit-coin-icon"
                  aria-hidden="true"
                  style={{
                    width: 14,
                    height: 14,
                    minWidth: 14,
                    flex: "0 0 14px",
                    backgroundImage: `url(${creditCoinArtUrl})`,
                    backgroundSize: "contain",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "center",
                  }}
                />
              );
              return (
            <motion.div
              key={incomePopupKey}
              className={`field-income-popup field-income-popup--ported${
                incomePopupAnchor?.beside ? " field-income-popup--beside" : ""
              }${
                incomePopupAnchor?.above ? " field-income-popup--above" : ""
              }${
                plainRewardCoin ? " reward-credit-plain reward-credit-plain--coin" : ""
              }${
                incomePopupTone === "stone"
                  ? " field-income-popup--stone"
                  : ""
              }`}
              data-field-income-popup="true"
              data-income-popup-tone={incomePopupTone}
              data-income-popup-host={
                incomePopupPlaceRef.current === "dvorishche"
                  ? "dvorishche"
                  : rewardCoinHost
              }
              data-income-popup-ported="true"
              style={
                incomePopupAnchor
                  ? ({
                      ["--income-popup-x" as string]: `${incomePopupAnchor.x}px`,
                      ["--income-popup-y" as string]: `${incomePopupAnchor.y}px`,
                    } as CSSProperties)
                  : undefined
              }
              {...(plainRewardCoin
                ? REWARD_CREDIT_FLOAT
                : {
                    initial: { opacity: 0, scale: 0.85 },
                    animate: { opacity: 1, scale: 1 },
                    exit: { opacity: 0, scale: 0.85 },
                    transition: { duration: 0.22, ease: "easeOut" as const },
                  })}
            >
              {plainRewardCoin ? (
                <span className="income-popup-label reward-credit-coin-label">
                  {coinMark}
                  {formatPlainCredit(lastIncomeAmount)}
                </span>
              ) : (
                <>
              {incomePopupTone === "stone" ? (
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
              ) : (
                coinMark
              )}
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
                </>
              )}
            </motion.div>
              );
            })()}
          {rewardCoinHost === "warehouse" &&
          warehouseGearGainPopup > 0 &&
          warehouseGearGainLabel &&
          rewardCreditKind === "gear" ? (
            <motion.div
              key={`field-warehouse-gear-gain-${warehouseGearGainPopup}-${warehouseGearGainLabel}`}
              className="field-income-popup field-income-popup--ported field-income-popup--above reward-credit-plain reward-credit-plain--gear"
              data-field-warehouse-gear-gain="true"
              style={
                warehouseGearGainAnchor
                  ? ({
                      ["--income-popup-x" as string]: `${warehouseGearGainAnchor.x}px`,
                      ["--income-popup-y" as string]: `${warehouseGearGainAnchor.y}px`,
                    } as CSSProperties)
                  : undefined
              }
              {...REWARD_CREDIT_FLOAT}
            >
              <span className="income-popup-label reward-credit-gear-label">
                <img
                  className="reward-credit-gear-icon"
                  src={creditGearArtUrl}
                  alt=""
                  draggable={false}
                />
                {warehouseGearGainLabel}
              </span>
            </motion.div>
          ) : null}
          {rewardCoinHost === "factory" &&
          juiceGainPopup > 0 &&
          juiceRewardLines.length > 0 &&
          rewardCreditKind === "juice" ? (
            <motion.div
              key={`field-factory-juice-gain-${juiceGainPopup}`}
              className="field-income-popup field-income-popup--ported field-income-popup--above reward-credit-plain reward-credit-plain--juice"
              data-field-factory-juice-gain="true"
              style={
                juiceGainAnchor
                  ? ({
                      ["--income-popup-x" as string]: `${juiceGainAnchor.x}px`,
                      ["--income-popup-y" as string]: `${juiceGainAnchor.y}px`,
                    } as CSSProperties)
                  : undefined
              }
              {...REWARD_CREDIT_FLOAT}
            >
              <span className="income-popup-label reward-credit-gear-label">
                <img
                  className="reward-credit-juice-icon"
                  src={factoryJuiceCreditArtUrl}
                  alt=""
                  draggable={false}
                />
                <span className="warehouse-resource-credit">
                  {juiceRewardLines.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </span>
              </span>
            </motion.div>
          ) : null}
        </AnimatePresence>
        </div>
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
      {debugCut ? null : (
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
              className="game-info-card streak-widget-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Посещения"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="streak-widget-hero">
                <img
                  className="streak-widget-art"
                  src={visitRewardsCalendarUrl}
                  alt=""
                  draggable={false}
                />
                <div className="streak-widget-brand">
                  <span className="streak-widget-title">Посещения</span>
                </div>
                <button
                  type="button"
                  className="inc-modal-close-btn"
                  aria-label="Закрыть"
                  onClick={dismissStreakWidget}
                />
              </div>
              <div className="streak-widget-sheet">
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
                          <img
                            className="streak-day-icon"
                            src={done ? visitDayCheckUrl : active ? visitDayStarUrl : visitDayLockUrl}
                            alt=""
                            draggable={false}
                          />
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
              <button
                type="button"
                className="streak-widget-btn warehouse-window-activate"
                onClick={dismissStreakWidget}
              >
                <img
                  className="streak-widget-btn-hand"
                  src={visitClaimHandUrl}
                  alt=""
                  draggable={false}
                />
                Забрать
              </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      )}

      {/* Activity results and mini-games sit outside the field stacking context,
          so the dim covers the whole HUD. */}
      {metelkaResultOpen ? (
        <div
          className="metelka-result-overlay"
          data-metelka-result="true"
          onClick={() => {
            if (metelkaFinishPanelOpen) {
              if (
                yardResultPanelClick({
                  surface: "result-panel",
                  claimBusy: metelkaClaimBusy,
                }) !== "claim"
              ) {
                return;
              }
              // Close the yard HUD, dismiss the panel, then drop the coin —
              // claim waits for the coin click (or METELKA_COIN_AUTO_CLAIM_MS).
              setSkyHudClosed(true);
              setYardResultPanelDismissed(true);
              revealMetelkaRewardCoin();
              return;
            }
            revealTutorialFarmCompleteSpeech();
            dismissMetelkaResult();
            revealMetelkaRewardCoin();
          }}
        >
          <div
            className="metelka-result-card"
            role="status"
            data-metelka-result-claim={metelkaFinishPanelOpen ? "true" : "false"}
            aria-busy={metelkaClaimBusy ? "true" : undefined}
          >
            <img
              className="metelka-result-art"
              src={metelkaWebArtUrl}
              alt=""
              width={56}
              height={56}
              draggable={false}
            />
            <p className="mini-game-result-count metelka-result-count">
              Очищено: {metelkaCaught}
            </p>
            {metelkaFinishPanelOpen && metelkaClaimError ? (
              <p className="metelka-result-count" role="alert">
                {metelkaClaimError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      {/* Full-screen mini-game modal — outside game-area to avoid clipping */}
      {activeMinigame && (
        <div
          className={`water-game-overlay${
            activeMinigame === "fertilizer"
              ? " water-game-overlay--gear-enter"
              : activeMinigame === "sun"
                ? " water-game-overlay--sun-enter"
                : activeMinigame === "water"
                  ? " water-game-overlay--juice-enter"
                  : ""
          }`}
        >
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
              showMoveHints={!tutorialDone}
              onComplete={(score, count) => handleMinigameComplete("fertilizer", score, count)}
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
      {debugCut ? null : (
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
              className="game-info-card lb-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="lb-modal-hero">
                <img
                  className="lb-modal-art"
                  src={ratingTrophyUrl}
                  alt=""
                  draggable={false}
                />
                <div className="lb-modal-brand">
                  <span className="lb-modal-brand-name">Рейтинг</span>
                </div>
                <button
                  type="button"
                  className="inc-modal-close-btn"
                  aria-label="Закрыть"
                  onClick={() => setShowXpHistory(false)}
                />
              </div>
              <div className="lb-modal-sheet">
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
                        <span
                          className={`xp-lb-rank${
                            i === 0
                              ? " xp-lb-rank-top1"
                              : i === 1
                                ? " xp-lb-rank-top2"
                                : i === 2
                                  ? " xp-lb-rank-top3"
                                  : ""
                          }`}
                        >
                          {i < 3 ? (
                            <img
                              className="xp-lb-medal"
                              src={
                                i === 0
                                  ? ratingMedal1Url
                                  : i === 1
                                    ? ratingMedal2Url
                                    : ratingMedal3Url
                              }
                              alt=""
                              draggable={false}
                            />
                          ) : (
                            `#${i + 1}`
                          )}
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
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      )}

      {debugCut ? null : (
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
              className="game-info-card lvl-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              {(() => {
                const prog = getLevelProgress(game.playerXP ?? 0);
                const pct = prog.isMax ? 100 : prog.xpNeeded ? Math.min(100, Math.round(prog.xpInLevel / prog.xpNeeded * 100)) : 100;
                const islandArtUrl = levelIslandArtUrl(prog.level);
                return (
                  <>
              <div className="lvl-modal-hero">
                <div className="lvl-modal-brand">
                  <div className="lvl-modal-nick">
                    {islandArtUrl ? (
                      <img
                        className="lvl-modal-island"
                        src={islandArtUrl}
                        alt=""
                        draggable={false}
                      />
                    ) : null}
                    <span className="lvl-modal-nick-name">{user?.nickname ?? user?.username}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="inc-modal-close-btn"
                  aria-label="Закрыть"
                  onClick={() => {
                    setShowLevelModal(false);
                  }}
                />
              </div>
              <div className="lvl-modal-sheet">
                  <div className="lvl-modal-row">
                    <div className="lvl-modal-copy">
                      <div className="lvl-modal-head">
                        <span className="lvl-modal-rank">{prog.name}</span>
                        <span className="lvl-modal-level">Уровень {prog.level}</span>
                      </div>
                      <div className="lvl-modal-bar" aria-hidden="true">
                        <div className="lvl-modal-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="lvl-modal-points">
                        {prog.isMax
                          ? <span>{prog.xpInLevel} опыт · MAX</span>
                          : <><span>{prog.xpInLevel} / {prog.xpNeeded} опыт</span><span>{pct}%</span></>
                        }
                      </div>
                    </div>
                  </div>
              </div>
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      )}
      {debugCut ? null : (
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
      )}
      {debugCut ? null : (
      <AnimatePresence>
        {showFieldGuide && (
          <FieldGuideModal
            flaskTab={resolveFlaskIncomeHelpTone({
              flaskGrey,
              treeCapital: Number(viewCapital) || 0,
            })}
            growthTab={farmStagesHelpInitialTab(viewMode)}
            treeGrowthMm={game.treeGrowthMM ?? displayGrowthMM}
            warehouseCapacity={warehouse.capacity}
            factoryLifetimeJuice={factory.lifetimeJuice}
            onClose={() => setShowFieldGuide(false)}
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
              className="game-info-card inc-modal"
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="inc-modal-hero">
                <img
                  className="inc-modal-art"
                  src={incomeHistoryScrollUrl}
                  alt=""
                  draggable={false}
                />
                <div className="inc-modal-brand">
                  <span className="inc-modal-brand-name">История</span>
                </div>
                <button
                  type="button"
                  className="inc-modal-close-btn"
                  aria-label="Закрыть"
                  onClick={() => setShowDepositInfo(false)}
                />
              </div>
              <div className="inc-modal-sheet">
                <div className="inc-modal-balance-block">
                  <div className="inc-modal-balance-copy">
                    <span className="inc-modal-balance-lbl">Текущий баланс</span>
                    <span className="inc-modal-balance-num">{formatRub(farmCapital.total)}</span>
                    <div className="inc-modal-earned-chip">
                      <span>Начислено за всё время</span>
                      <span className="inc-modal-earned-val">+{formatRub(balances.earned)}</span>
                    </div>
                  </div>
                  <img
                    className="inc-modal-bag"
                    src={incomeHistoryBagUrl}
                    alt=""
                    draggable={false}
                  />
                </div>

              <div className="inc-modal-stats">
                <div className="inc-modal-stat">
                  <span className="inc-modal-stat-val">12%</span>
                  <span className="inc-modal-stat-lbl">Базовая ставка</span>
                </div>
                <div className="inc-modal-stat">
                  <span className="inc-modal-stat-val">{sessionHistory.length}</span>
                  <span className="inc-modal-stat-lbl">Количество операций</span>
                </div>
                <div className="inc-modal-stat">
                  <span className="inc-modal-stat-val">
                    {sessionHistory.length > 0 ? formatPercent(avgPercent) : "—"}
                  </span>
                  <span className="inc-modal-stat-lbl">Средний процент начислений</span>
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
                                <span className="inc-txn-leading">
                                  <span className="inc-txn-date">{s.date}</span>
                                  {s.source ? (
                                    <img
                                      className="inc-txn-source"
                                      src={
                                        s.source === "tree"
                                          ? incomeHistoryTreeUrl
                                          : s.source === "storage"
                                            ? incomeHistoryWarehouseUrl
                                            : s.source === "juice"
                                              ? incomeHistoryFactoryUrl
                                              : s.source === "yard"
                                                ? incomeHistoryYardUrl
                                                : incomeHistoryBookUrl
                                      }
                                      alt=""
                                      draggable={false}
                                      data-income-source={s.source}
                                    />
                                  ) : null}
                                </span>
                                <span className="inc-txn-amount">+{formatRub(s.total)}</span>
                              </div>
                              <div className="inc-txn-meta">
                                {s.kind === "metelka" && (
                                  <span className="inc-txn-tag inc-txn-tag-remainder">
                                    Остаток {formatRub(s.total)}
                                  </span>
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
                                {(s.kind === "activity" ||
                                  s.kind === "tutorial" ||
                                  s.kind === "metelka") && (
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
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      )}

    </div>
  );
}
