import { useEffect, useLayoutEffect, useCallback, useRef, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { api } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { localCalendarDateISO, UserState } from "@/lib/engine";
import {
  applyVisibleVisitToState,
  msUntilNextVisibleVisitCheck,
  shouldSendVisibleVisit,
} from "@/lib/visibleVisit";
import { emptyV2CareState, normalizeV2Care } from "@/lib/economyV2CareClient";
import { emptyV2RootsState, normalizeV2Roots } from "@/lib/v2Roots";
import {
  normalizeEconomyV3AutoTransfer,
  normalizeEconomyV3RootsSnapshot,
} from "@/lib/v3Roots";
import { isEconomyV3GameCycleEnabled } from "@/lib/v3GameCycle";
import { normalizeV2Excess } from "@/components/v2/EconomyV2EnergyDebugControls";
import { clearPersistedEconomyClocks } from "@/lib/persistedEconomyClocks";
import { hydrateAppleProgress } from "@/lib/appleProgressStorage";
import landingFarmMarkUrl from "@/assets/landing-farm-mark.webp";
import bootProgressTrackUrl from "@/assets/boot-progress-track.webp";
import bootProgressFillUrl from "@/assets/boot-progress-fill.webp";
import {
  BOOT_CAP_LEFT,
  BOOT_FILL_END,
  BOOT_MIN_MS,
  bootArtProgress,
  bootCreep,
  bootFillEdge,
} from "@/lib/bootScreen";
import {
  BOOT_STATE_ATTEMPTS,
  bootArtStallExpired,
  bootRetryDelayMs,
  shouldRetryBootFetch,
} from "@/lib/bootNetwork";
import {
  BOOT_ART_STALL_MS,
  BOOT_CAMERA_WAIT_MS,
  confirmFieldBootImages,
  fieldArtReady,
  fieldBootArtUrls,
  fieldBootFrameLabel,
  preloadFieldBootArt,
  waitForFieldCamera,
} from "@/lib/fieldBootFrame";
import GamePage from "@/pages/GamePage";
import OnboardingPage from "@/pages/OnboardingPage";
import AuthPage from "@/pages/AuthPage";
import LandingPage from "@/pages/LandingPage";
import CapyFieldPreview from "@/components/CapyFieldPreview";
import AppBuildMarks from "@/components/AppBuildMarks";
import "@/bank.css";

// Локальные расширения (файлы исключены из репозитория)
import.meta.glob("/src/local/*.tsx", { eager: true });

let bootStartMs = 0;

function bootOrigin() {
  if (!bootStartMs) bootStartMs = Date.now();
  return bootStartMs;
}

function resetBootOrigin() {
  bootStartMs = 0;
}

function BootScreen({
  progress,
  fading = false,
  failed = false,
  onRetry,
}: {
  progress: number;
  fading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
}) {
  const edge = bootFillEdge(progress);
  const capSpan = BOOT_FILL_END - BOOT_CAP_LEFT;
  const bodyEdge = Math.max(0.022, edge - capSpan + 0.012);
  const shift = (BOOT_FILL_END - edge) * 100;
  const showGreen = progress > 0.012;
  return (
    <div
      className={`kapitsa-boot-overlay${fading ? " is-fading" : ""}`}
      role="status"
      aria-label={failed ? "Не удалось загрузить изображения фермы" : "Загрузка"}
    >
      <div className="bank-app">
        <div className="kapitsa-stage kapitsa-field-bg bank-app--boot">
          <div className="bank-loading">
        <div className="boot-composition">
        <span className="bank-loading-icon" aria-hidden="true">
          <img
            className="bank-loading-safe"
            src={landingFarmMarkUrl}
            alt=""
            draggable={false}
          />
        </span>
        <div className="boot-bar" aria-hidden="true">
          <img
            className="boot-bar-art"
            src={bootProgressTrackUrl}
            alt=""
            draggable={false}
          />
          {showGreen ? (
            <>
              <div
                className="boot-bar-fill"
                style={{ clipPath: `inset(0 ${(1 - bodyEdge) * 100}% 0 0)` }}
              >
                <img
                  className="boot-bar-art"
                  src={bootProgressFillUrl}
                  alt=""
                  draggable={false}
                />
              </div>
              <div
                className="boot-bar-cap"
                style={{
                  clipPath: `inset(0 0 0 ${BOOT_CAP_LEFT * 100}%)`,
                  transform: `translateX(-${shift}%)`,
                }}
              >
                <img
                  className="boot-bar-art"
                  src={bootProgressFillUrl}
                  alt=""
                  draggable={false}
                />
              </div>
            </>
          ) : null}
        </div>
        {failed ? (
          <div className="boot-retry">
            <p className="boot-retry-text">Не удалось загрузить изображения фермы.</p>
            <button type="button" className="boot-retry-btn" onClick={onRetry}>
              Повторить загрузку
            </button>
          </div>
        ) : null}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}

function AuthBoot() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    bootOrigin();
    let raf = 0;
    const tick = () => {
      setProgress(bootCreep(Date.now() - bootOrigin()));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <BootScreen progress={progress} />;
}

// ---- Main app shell (authenticated) ----
function AppShell() {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<UserState | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [bootProgressValue, setBootProgressValue] = useState(() =>
    bootCreep(Date.now() - bootOrigin()),
  );
  const [bootFading, setBootFading] = useState(false);
  const [bootHold, setBootHold] = useState(true);
  const [frameReady, setFrameReady] = useState(false);
  const [worldMounted, setWorldMounted] = useState(false);
  const [bootArtError, setBootArtError] = useState(false);
  const [bootArtDecoded, setBootArtDecoded] = useState(0);
  const [bootArtTotal, setBootArtTotal] = useState(0);
  const [bootToken, setBootToken] = useState(0);
  const bootAgain = useRef(false);
  const fullSince = useRef(0);
  const bootRunRef = useRef(0);
  const loadInFlight = useRef(false);
  const artAutoRetry = useRef(0);
  const stateAutoRetry = useRef(0);
  const logoutRef = useRef(logout);
  logoutRef.current = logout;
  const recordedVisitDateRef = useRef<string | null>(null);
  const visitInFlightRef = useRef<string | null>(null);

  const loadState = useCallback(async () => {
    if (loadInFlight.current) return;
    if (bootAgain.current) {
      resetBootOrigin();
      bootOrigin();
      fullSince.current = 0;
      setBootProgressValue(0.02);
      setBootFading(false);
      setBootHold(true);
    }
    loadInFlight.current = true;
    bootAgain.current = true;
    setBootToken((token) => token + 1);
    setFrameReady(false);
    setWorldMounted(false);
    try {
      setLoading(true);
      let data: Awaited<ReturnType<typeof api.getState>> | undefined;
      for (let attempt = 0; attempt < BOOT_STATE_ATTEMPTS; attempt++) {
        try {
          if (document.visibilityState === "visible") {
            data = await api.recordVisibleVisit();
            recordedVisitDateRef.current = localCalendarDateISO();
          } else {
            data = await api.getState();
          }
          break;
        } catch (err) {
          const status = (err as { status?: number })?.status;
          if (status === 401) {
            await logoutRef.current();
            return;
          }
          if (!shouldRetryBootFetch(status, attempt, BOOT_STATE_ATTEMPTS)) throw err;
          await new Promise((resolve) => window.setTimeout(resolve, bootRetryDelayMs(attempt)));
        }
      }
      if (!data) return;
      if (!data.exists) {
        // Account wipe / first run — drop F5 flask + Metelka clocks too.
        // Otherwise T(0) resumes at ~56:00 and grey flask at ~4h (T=5 leftover).
        clearPersistedEconomyClocks();
        setOnboarding(true);
        setLoading(false);
        return;
      }
      const history = (data.history ?? []) as UserState["history"];
      const v3Roots = normalizeEconomyV3RootsSnapshot(data.game!.v3Roots);
      const useV3 = isEconomyV3GameCycleEnabled(v3Roots);

      const userState: UserState = {
      balances: {
        ...data.balances!,
        vaultBalance: data.balances?.vaultBalance ?? 0,
      },
      game: {
        ...(data.game! as UserState["game"]),
        xpHistory: data.game!.xpHistory ?? [],
        tutorialDone: data.game!.tutorialDone ?? true,
        sproutPlanted:
          data.game!.sproutPlanted === true ||
          data.game!.tutorialDone === true,
        // v3 exclusive: do not hydrate v2 Care / bank / roots into the live cycle.
        v2EnergySeconds: useV3 ? 0 : (data.game!.v2EnergySeconds ?? 0),
        v2EnergyAnchorAt: useV3 ? null : (data.game!.v2EnergyAnchorAt ?? null),
        v2Care: useV3 ? emptyV2CareState() : normalizeV2Care(data.game!.v2Care),
        v2Roots: useV3 ? emptyV2RootsState() : normalizeV2Roots(data.game!.v2Roots),
        v2Excess: normalizeV2Excess(data.game!.v2Excess),
        v3Roots,
        v3AutoTransfer: normalizeEconomyV3AutoTransfer(
          data.game!.v3AutoTransfer,
        ),
        appleProgress: hydrateAppleProgress(data.game!.appleProgress),
        warehouse: data.game!.warehouse,
      },
      history,
      incomeByPreset: data.incomeByPreset ?? [],
    };
    if (!useV3 && userState.game.v2Care?.inProgress) {
      // v2 Care UI is gated by v2Care.* — do not force v1 sessionInProgress.
      userState.game.water = userState.game.v2Care.completed.water;
      userState.game.sun = userState.game.v2Care.completed.sun;
      userState.game.fertilizer = userState.game.v2Care.completed.fertilizer;
    }
      setState(userState);
    } catch {
      // Attempts are exhausted. A later online event calls loadState once more.
    } finally {
      setLoading(false);
      loadInFlight.current = false;
    }
  }, []);

  useEffect(() => { loadState(); }, [loadState]);

  const visitWatchOn = state != null && !onboarding;
  useEffect(() => {
    if (!visitWatchOn) return;
    let cancelled = false;
    let timer = 0;
    const clearTimer = () => {
      if (timer) window.clearTimeout(timer);
      timer = 0;
    };
    const arm = () => {
      clearTimer();
      if (cancelled || document.visibilityState !== "visible") return;
      const localDate = localCalendarDateISO();
      timer = window.setTimeout(() => {
        void tick();
      }, msUntilNextVisibleVisitCheck(new Date(), recordedVisitDateRef.current, localDate));
    };
    const tick = async () => {
      if (cancelled) return;
      const localDate = localCalendarDateISO();
      if (
        !shouldSendVisibleVisit({
          visibilityState: document.visibilityState,
          localDate,
          recordedDate: recordedVisitDateRef.current,
          inFlightDate: visitInFlightRef.current,
        })
      ) {
        arm();
        return;
      }
      visitInFlightRef.current = localDate;
      try {
        const data = await api.recordVisibleVisit();
        if (cancelled) return;
        recordedVisitDateRef.current = localDate;
        if (data.exists && data.game) {
          setState((prev) => (prev ? applyVisibleVisitToState(prev, data) : prev));
        }
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 401) {
          cancelled = true;
          clearTimer();
          return;
        }
      } finally {
        if (visitInFlightRef.current === localDate) visitInFlightRef.current = null;
      }
      if (!cancelled) arm();
    };
    document.addEventListener("visibilitychange", tick);
    void tick();
    return () => {
      cancelled = true;
      clearTimer();
      document.removeEventListener("visibilitychange", tick);
    };
  }, [visitWatchOn]);

  useEffect(() => {
    const onOnline = () => {
      if (bootArtError) {
        if (artAutoRetry.current >= BOOT_STATE_ATTEMPTS) return;
        artAutoRetry.current += 1;
        retryBootArt();
        return;
      }
      if (!loadInFlight.current && !loading && state === null && !onboarding) {
        if (stateAutoRetry.current >= BOOT_STATE_ATTEMPTS) return;
        stateAutoRetry.current += 1;
        void loadState();
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
    // retryBootArt is recreated each render and only called from this event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootArtError, loading, state, onboarding, loadState]);

  useEffect(() => {
    if (loading || !bootHold || bootFading || onboarding || !state) return;
    const game = state.game;
    const run = ++bootRunRef.current;
    setFrameReady(false);
    setWorldMounted(false);
    setBootArtError(false);
    let cancelled = false;
    let mountTimer = 0;
    const urls = fieldBootArtUrls(game);
    setBootArtDecoded(0);
    setBootArtTotal(urls.length);
    let lastProgressAt = Date.now();
    let stallTimer = 0;
    const armStall = () => {
      window.clearTimeout(stallTimer);
      const since = lastProgressAt;
      stallTimer = window.setTimeout(() => {
        if (cancelled || bootRunRef.current !== run) return;
        if (!bootArtStallExpired(Date.now(), since, BOOT_ART_STALL_MS)) {
          armStall();
          return;
        }
        setBootArtError(true);
      }, BOOT_ART_STALL_MS);
    };
    armStall();
    void preloadFieldBootArt(urls, {
      onProgress: (decoded, total) => {
        if (cancelled || bootRunRef.current !== run) return;
        setBootArtDecoded(decoded);
        setBootArtTotal(total);
        if (decoded > 0) {
          lastProgressAt = Date.now();
          armStall();
          setBootArtError(false);
        }
      },
    }).then((arts) => {
      window.clearTimeout(stallTimer);
      if (cancelled || bootRunRef.current !== run) return;
      if (!fieldArtReady(arts)) {
        setWorldMounted(false);
        setBootArtError(true);
        return;
      }
      setBootArtError(false);
      // Keep GamePage unmounted for the existing logo minimum so its
      // mount effects do not run while the player still has to see the boot screen.
      const wait = Math.max(0, BOOT_MIN_MS - (Date.now() - bootOrigin()));
      mountTimer = window.setTimeout(() => {
        if (cancelled || bootRunRef.current !== run) return;
        setWorldMounted(true);
      }, wait);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(mountTimer);
      window.clearTimeout(stallTimer);
    };
    // state is read for this boot cycle only. Later game updates must not reload the field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, bootHold, bootFading, onboarding, bootToken]);

  useLayoutEffect(() => {
    if (!worldMounted || onboarding) return;
    let cancelled = false;
    let stallTimer = 0;
    let lastProgressAt = Date.now();
    const sceneDeadline = Date.now() + BOOT_CAMERA_WAIT_MS;
    const failArt = () => {
      if (cancelled) return;
      setFrameReady(false);
      setWorldMounted(false);
      setBootArtError(true);
    };
    const armStall = () => {
      window.clearTimeout(stallTimer);
      const since = lastProgressAt;
      stallTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (!bootArtStallExpired(Date.now(), since, BOOT_ART_STALL_MS)) {
          armStall();
          return;
        }
        failArt();
      }, BOOT_ART_STALL_MS);
    };
    const start = () => {
      if (cancelled) return;
      const area = document.querySelector(".game-area");
      if (!(area instanceof HTMLElement)) {
        if (Date.now() >= sceneDeadline) {
          failArt();
          return;
        }
        requestAnimationFrame(start);
        return;
      }
      void (async () => {
        armStall();
        const arts = await confirmFieldBootImages(area, {
          onProgress: (settled) => {
            if (cancelled || settled <= 0) return;
            lastProgressAt = Date.now();
            armStall();
          },
        });
        window.clearTimeout(stallTimer);
        if (cancelled) return;
        if (arts.length === 0) {
          if (Date.now() < sceneDeadline) {
            requestAnimationFrame(start);
            return;
          }
          area.dataset.fieldBootFrame = "partial";
          area.dataset.fieldBootFrameErrors = "1";
          failArt();
          return;
        }
        const camera = await waitForFieldCamera(area, Date.now() + BOOT_CAMERA_WAIT_MS);
        if (cancelled) return;
        const label = fieldBootFrameLabel(arts, camera);
        area.dataset.fieldBootFrame = label;
        area.dataset.fieldBootFrameErrors = String(
          arts.filter((art) => art.status !== "decoded").length +
            (camera === "timeout" ? 1 : 0),
        );
        if (label !== "ready") {
          failArt();
          return;
        }
        setBootArtError(false);
        setFrameReady(true);
      })();
    };
    start();
    return () => {
      cancelled = true;
      window.clearTimeout(stallTimer);
    };
  }, [worldMounted, onboarding]);

  useEffect(() => {
    if (bootFading || !bootHold) return;
    let raf = 0;
    const tick = () => {
      const elapsed = Date.now() - bootOrigin();
      const dataReady = !loading && (state !== null || onboarding);
      const ready = dataReady && (onboarding || frameReady);
      const failed = !loading && state === null && !onboarding;
      if (failed) {
        if (elapsed >= BOOT_MIN_MS) {
          setBootHold(false);
          return;
        }
        setBootProgressValue(bootCreep(elapsed));
        raf = requestAnimationFrame(tick);
        return;
      }
      if (bootArtError) {
        fullSince.current = 0;
        setBootProgressValue(bootArtProgress(bootArtDecoded, bootArtTotal));
        raf = requestAnimationFrame(tick);
        return;
      }
      if (ready && elapsed >= BOOT_MIN_MS) {
        setBootProgressValue(1);
        if (!fullSince.current) fullSince.current = Date.now();
        if (Date.now() - fullSince.current >= 120) setBootFading(true);
      } else if (bootArtTotal > 0) {
        fullSince.current = 0;
        const ratio = bootArtProgress(bootArtDecoded, bootArtTotal);
        setBootProgressValue(ratio > 0 ? ratio : Math.min(0.04, bootCreep(elapsed)));
      } else {
        fullSince.current = 0;
        setBootProgressValue(bootCreep(elapsed));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [bootArtDecoded, bootArtError, bootArtTotal, bootFading, bootHold, loading, onboarding, state, frameReady]);

  useEffect(() => {
    if (!bootFading) return;
    const hide = window.setTimeout(() => setBootHold(false), 320);
    return () => window.clearTimeout(hide);
  }, [bootFading]);

  async function handleOnboardingComplete(capital: number) {
    try {
      clearPersistedEconomyClocks();
      await api.initAccount(capital);
    } catch (err: any) {
      if (err?.status === 401) {
        await logout();
        return;
      }
      throw err;
    }
    setOnboarding(false);
    await loadState();
  }

  function handleStateChange(next: UserState) { setState(next); }

  function retryBootArt() {
    fullSince.current = 0;
    setBootArtError(false);
    setFrameReady(false);
    setWorldMounted(false);
    setBootArtDecoded(0);
    setBootProgressValue(0);
    setBootToken((token) => token + 1);
  }

  const shell = onboarding ? (
    <div className="bank-app">
      <OnboardingPage onComplete={handleOnboardingComplete} />
    </div>
  ) : !state ? (
    <div className="bank-app">
      <div className="bank-loading">
        <p>Ошибка загрузки. Попробуйте обновить страницу.</p>
      </div>
    </div>
  ) : (
    <div className="bank-app">
      <div className="status-bar" />
      <main className="bank-main bank-main-full">
        <GamePage
          state={state}
          onStateChange={handleStateChange}
          notif={false}
          onClearNotif={() => {}}
          onResetAccount={() => { setState(null); setOnboarding(true); }}
        />
      </main>
    </div>
  );

  const mountWorld = state !== null && !onboarding && worldMounted;

  if (bootArtError || loading || (bootHold && !bootFading && !mountWorld)) {
    return (
      <BootScreen
        progress={bootProgressValue}
        failed={bootArtError}
        onRetry={retryBootArt}
      />
    );
  }

  return (
    <>
      {shell}
      {bootHold ? (
        <BootScreen progress={bootProgressValue} fading={bootFading} />
      ) : null}
    </>
  );
}

// ---- Root ----
type Screen = "landing" | "login" | "register";

function authScreenFromLocation(): Screen {
  const auth = new URLSearchParams(window.location.search).get("auth");
  if (auth === "login" || auth === "register") return auth;
  return "landing";
}

function writeAuthScreen(screen: Screen) {
  const url = new URL(window.location.href);
  if (screen === "landing") url.searchParams.delete("auth");
  else url.searchParams.set("auth", screen);
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next === current) return;
  window.history.pushState({ authScreen: screen }, "", next);
}

function Root() {
  const { user, loading } = useAuth();
  const [screen, setScreenState] = useState<Screen>(authScreenFromLocation);
  const hasResetToken =
    Boolean(new URLSearchParams(window.location.search).get("token"));

  function setScreen(next: Screen) {
    setScreenState(next);
    writeAuthScreen(next);
  }

  useEffect(() => {
    const onPop = () => setScreenState(authScreenFromLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!loading && !user) resetBootOrigin();
  }, [loading, user]);

  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("capyField")) {
    return <CapyFieldPreview />;
  }

  if (loading) {
    return <AuthBoot />;
  }

  if (!user) {
    if (!hasResetToken && screen === "landing") {
      return (
        <LandingPage
          onLogin={() => setScreen("login")}
          onRegister={() => setScreen("register")}
        />
      );
    }
    return (
      <div className="bank-app">
        <AuthPage
          initialMode={screen === "landing" ? "login" : screen}
          onScreenChange={setScreen}
          onBack={hasResetToken ? undefined : () => setScreen("landing")}
        />
      </div>
    );
  }

  return <AppShell />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Root />
        <AppBuildMarks />
      </AuthProvider>
    </QueryClientProvider>
  );
}
