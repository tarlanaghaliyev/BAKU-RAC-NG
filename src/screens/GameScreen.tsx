import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { GameHud } from '../components/GameHud';
import { UI_ASSETS } from '../data/assets';
import { getMapById } from '../data/maps';
import {
  computeUpgradedVehicleStats,
  getDefaultQarpizVehicleId,
  getQarpizCargoSpec,
  getVehicleById,
} from '../data/vehicles';
import { getTourStageById } from '../data/tour';
import { buildGameHtml } from '../game/gameHtml';
import { getDailyMissionRewardStatus } from '../utils/storage';
import type {
  CargoType,
  GameOverReason,
  GameUiState,
  GhostSample,
  MissionId,
  RunSimulationConfig,
  SavedProfile,
  TestDriveConfig,
  TourStageId,
  VehicleControlInput,
  VehicleId,
  WebViewToRNMessage,
} from '../types/game';

interface GameScreenProps {
  profile: SavedProfile;
  testDrive: TestDriveConfig | null;
  activeMissionId: MissionId | null;
  activeCargoType?: CargoType;
  activeTourStageId?: TourStageId | null;
  missionVehicleId?: VehicleId | null;
  onCommitRun: (
    finalDistance: number,
    finalRunCoins: number,
    finalRunBlackGold?: number,
    isTestDrive?: boolean,
    completedMissionId?: MissionId,
    deliveredMelons?: number,
    runMeta?: {
      ghostSamples?: GhostSample[];
      smoothLandings?: number;
      crashReason?: GameOverReason;
    }
  ) => { nextProfile: SavedProfile; isNewRecord: boolean };
  onSpendBlackGold: (amount: number) => boolean;
  onRecordDailyProgress: (kind: 'flips' | 'radars', delta: number) => void;
  onCompleteTutorial: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenStats: () => void;
  onReturnHome: () => void;
  onToggleSound: () => void;
}

function resolveEffectiveVehicleId(
  profile: SavedProfile,
  testDrive: TestDriveConfig | null,
  activeMissionId: MissionId | null,
  missionVehicleId?: VehicleId | null
): VehicleId {
  const raw =
    testDrive?.vehicleId ?? missionVehicleId ?? profile.selectedVehicleId;
  if (activeMissionId === 'mission_watermelon') {
    return getDefaultQarpizVehicleId(raw, profile.unlockedVehicles);
  }
  return raw;
}

function resolveEffectiveMapId(
  profile: SavedProfile,
  testDrive: TestDriveConfig | null,
  activeTourStageId?: TourStageId | null
) {
  if (activeTourStageId) {
    const st = getTourStageById(activeTourStageId);
    if (st) return st.mapId;
  }
  return testDrive?.mapId ?? profile.selectedMapId;
}

function buildRunConfig(
  profile: SavedProfile,
  testDrive: TestDriveConfig | null,
  activeMissionId: MissionId | null,
  missionVehicleId?: VehicleId | null,
  activeCargoType?: CargoType,
  activeTourStageId?: TourStageId | null
): RunSimulationConfig {
  const activeVehicleId = resolveEffectiveVehicleId(
    profile,
    testDrive,
    activeMissionId,
    missionVehicleId
  );
  const activeMapId = resolveEffectiveMapId(
    profile,
    testDrive,
    activeTourStageId
  );
  const vehicle = getVehicleById(activeVehicleId);
  const upgrades = profile.upgradesByVehicle[activeVehicleId];
  const map = getMapById(activeMapId);
  const missionRewardStatus = getDailyMissionRewardStatus(profile);
  return {
    vehicleId: activeVehicleId,
    riderType: vehicle.riderType ?? 'car',
    gaugeStyle: vehicle.gaugeStyle,
    mapId: activeMapId,
    missionId: activeMissionId ?? undefined,
    cargoType: activeMissionId === 'mission_watermelon' ? (activeCargoType ?? 'watermelon') : undefined,
    tourStageId: activeTourStageId ?? undefined,
    missionFullRewardAvailable: missionRewardStatus.hasFullReward,
    licensePlate: profile.selectedPlate,
    bestDistance:
      testDrive || activeMissionId
        ? 0
        : (profile.bestDistanceByMap[activeMapId] ?? 0),
    soundEnabled: profile.settings.soundEnabled,
    musicWindEnabled: profile.settings.musicWindEnabled,
    manualNitro: profile.settings.manualNitro,
    crashPhotoEnabled: profile.settings.crashPhotoEnabled !== false,
    ghostEnabled: profile.settings.ghostCarEnabled !== false,
    ghostSamples: !activeMissionId
      ? profile.ghostReplaysByMap?.[activeMapId]
      : undefined,
    upgrades,
    stats: computeUpgradedVehicleStats(activeVehicleId, upgrades),
    passiveBonus: vehicle.passiveBonus,
    surfaceType: map.surfaceType,
    weather: map.weather,
    isCoastal: map.isCoastal,
    isDaylightCycle: map.isDaylightCycle,
    hasBridges: map.hasBridges,
    hasRadarCameras: map.hasRadarCameras,
    hasXezriWind: map.hasXezriWind,
    hasMudPatches: map.hasMudPatches,
    hasSnowPatches: map.hasSnowPatches,
    hasSpeedBumps: map.hasSpeedBumps,
    hasCobbleBumps: map.hasCobbleBumps,
    landmarkKeys: map.landmarkKeys,
    propKeys: map.propKeys,
    roadTopColor: map.roadTopColor,
    roadBodyColor: map.roadBodyColor,
    subsoilTopColor: map.subsoilTopColor,
    subsoilBotColor: map.subsoilBotColor,
    horizonFogColor: map.horizonFogColor,
  };
}

function createInitialUiState(
  profile: SavedProfile,
  testDrive: TestDriveConfig | null,
  activeMissionId: MissionId | null,
  missionVehicleId?: VehicleId | null,
  activeCargoType?: CargoType,
  activeTourStageId?: TourStageId | null
): GameUiState {
  const activeVehicleId = resolveEffectiveVehicleId(
    profile,
    testDrive,
    activeMissionId,
    missionVehicleId
  );
  const activeMapId = resolveEffectiveMapId(
    profile,
    testDrive,
    activeTourStageId
  );
  const cargoSpec = getQarpizCargoSpec(activeVehicleId);
  const isXonca = activeCargoType === 'novruz_xonca';
  return {
    isReady: false,
    isTestDrive: Boolean(testDrive),
    activeMissionId,
    activeCargoType: activeCargoType ?? 'watermelon',
    activeTourStageId: activeTourStageId ?? null,
    bazaarCheckpoint: null,
    missionHud:
      activeMissionId === 'mission_watermelon'
        ? {
            missionId: 'mission_watermelon',
            cargoType: activeCargoType ?? 'watermelon',
            xoncaWarned: false,
            melonsLeft: isXonca ? 1 : 2,
            melonsMax: isXonca ? 1 : cargoSpec.capacity,
            targetDistance: 500,
            bazaarMultiplier: 1.0,
          }
        : activeMissionId === 'mission_wedding'
          ? {
              missionId: 'mission_wedding',
              convoyDistance: 95,
              festivity: 0,
              inConvoyZone: true,
            }
          : undefined,
    isGameOver: false,
    gameOverReason: null,
    isNewRecord: false,
    canRevive: !activeMissionId,
    snapshotUri: null,
    distance: 0,
    bestDistance: profile.bestDistanceByMap[activeMapId] ?? 0,
    speed: 0,
    fuel: 100,
    runCoins: 0,
    runBlackGold: 0,
    totalBlackGold: profile.blackGold,
    totalCoins: profile.totalCoins,
    isAirborne: false,
    turboRemaining: 0,
    nitroCharge: 0,
    nitroActive: false,
    windPhase: 'CALM',
    windStrength: 0,
    inMud: false,
    inSnow: false,
    soundEnabled: profile.settings.soundEnabled,
    selectedPlate: profile.selectedPlate,
    activeVehicleName: getVehicleById(activeVehicleId).name,
    activeMapName: getMapById(activeMapId).name,
    fps: 60,
    showDebugFps: false,
  };
}

const WEB_NO_SELECT_STYLE =
  Platform.OS === 'web'
    ? ({
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      } as Record<string, string>)
    : undefined;

/**
 * Fullscreen landscape gameplay host (Native WebView on iOS/Android, borderless iframe on Web):
 * - Surgically builds lightweight HTML for ONLY the active vehicle + active map + active engine WAV
 * - Supports Free Test Drive (locked vehicles/maps), Local Missions, and 1x Qara Qızıl Revive
 * - Clean transparent metal pedals + PC keyboard controls on Web
 */
export const GameScreen: React.FC<GameScreenProps> = ({
  profile,
  testDrive,
  activeMissionId,
  activeCargoType,
  activeTourStageId,
  missionVehicleId,
  onCommitRun,
  onSpendBlackGold,
  onRecordDailyProgress,
  onCompleteTutorial,
  onOpenGarage,
  onOpenSettings,
  onOpenStats,
  onReturnHome,
  onToggleSound,
}) => {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<object>>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const controlsRef = useRef<VehicleControlInput>({
    throttle: 0,
    brake: 0,
  });

  const profileRef = useRef<SavedProfile>(profile);
  const testDriveRef = useRef<TestDriveConfig | null>(testDrive);
  testDriveRef.current = testDrive;
  const activeMissionRef = useRef<MissionId | null>(activeMissionId);
  activeMissionRef.current = activeMissionId;
  const activeCargoRef = useRef<CargoType | undefined>(activeCargoType);
  activeCargoRef.current = activeCargoType;
  const activeTourRef = useRef<TourStageId | null | undefined>(activeTourStageId);
  activeTourRef.current = activeTourStageId;
  const missionVehicleRef = useRef<VehicleId | null | undefined>(missionVehicleId);
  missionVehicleRef.current = missionVehicleId;
  const webViewReadyRef = useRef(false);
  const latestRunMetricsRef = useRef<{
    distance: number;
    runCoins: number;
    runBlackGold: number;
  }>({
    distance: 0,
    runCoins: 0,
    runBlackGold: 0,
  });
  const bankedCoinsRef = useRef(0);
  const bankedBlackGoldRef = useRef(0);
  const runCommittedRef = useRef(false);
  const lastCoinHapticMsRef = useRef(0);

  const [brakeActive, setBrakeActive] = useState(false);
  const [throttleActive, setThrottleActive] = useState(false);
  const [nitroPressed, setNitroPressed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  const [coinCombo, setCoinCombo] = useState(0);
  const coinComboTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [uiState, setUiState] = useState<GameUiState>(() =>
    createInitialUiState(
      profile,
      testDrive,
      activeMissionId,
      missionVehicleId,
      activeCargoType,
      activeTourStageId
    )
  );

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    return () => {
      if (coinComboTimerRef.current) clearTimeout(coinComboTimerRef.current);
    };
  }, []);

  // Unified cross-platform bridge command sender (iframe postMessage on Web, injectJavaScript on Native)
  const postToEngine = useCallback(
    (webPayload: Record<string, unknown>, nativeJs: string) => {
      if (Platform.OS === 'web') {
        iframeRef.current?.contentWindow?.postMessage(webPayload, '*');
      } else {
        webViewRef.current?.injectJavaScript(nativeJs);
      }
    },
    []
  );

  const effectiveVehicleId = resolveEffectiveVehicleId(
    profile,
    testDrive,
    activeMissionId,
    missionVehicleId
  );
  const effectiveMapId = resolveEffectiveMapId(
    profile,
    testDrive,
    activeTourStageId
  );

  // Surgical per-run HTML payload (~75% lighter): memoized per active vehicle + map + mission + cargo + tour + upgrade levels
  const runSignature = `${effectiveVehicleId}|${effectiveMapId}|${Boolean(testDrive)}|${activeMissionId ?? ''}|${activeCargoType ?? ''}|${activeTourStageId ?? ''}|${JSON.stringify(
    profile.upgradesByVehicle[effectiveVehicleId]
  )}`;
  const gameHtml = useMemo(
    () =>
      buildGameHtml(
        buildRunConfig(
          profileRef.current,
          testDriveRef.current,
          activeMissionRef.current,
          missionVehicleRef.current,
          activeCargoRef.current,
          activeTourRef.current
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runSignature]
  );

  // Sync profile changes & live audio/nitro settings to engine without reloading HTML
  useEffect(() => {
    const prevSnd = profileRef.current.settings.soundEnabled;
    const prevMsc = profileRef.current.settings.musicWindEnabled;
    const prevManualNitro = profileRef.current.settings.manualNitro;
    const prevCrashPhoto = profileRef.current.settings.crashPhotoEnabled !== false;
    const prevGhostEnabled = profileRef.current.settings.ghostCarEnabled !== false;
    profileRef.current = profile;

    const actVehId = resolveEffectiveVehicleId(
      profile,
      testDriveRef.current,
      activeMissionRef.current,
      missionVehicleRef.current
    );
    const actMapId = testDriveRef.current?.mapId ?? profile.selectedMapId;

    setUiState((prev) => ({
      ...prev,
      totalCoins: profile.totalCoins,
      totalBlackGold: profile.blackGold,
      soundEnabled: profile.settings.soundEnabled,
      selectedPlate: profile.selectedPlate,
      activeVehicleName: getVehicleById(actVehId).name,
      activeMapName: getMapById(actMapId).name,
    }));

    if (
      webViewReadyRef.current &&
      (prevSnd !== profile.settings.soundEnabled ||
        prevMsc !== profile.settings.musicWindEnabled)
    ) {
      postToEngine(
        {
          type: 'SET_AUDIO_SETTINGS',
          soundEnabled: profile.settings.soundEnabled,
          musicWindEnabled: profile.settings.musicWindEnabled,
        },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setAudioSettings(${
          profile.settings.soundEnabled ? 'true' : 'false'
        },${profile.settings.musicWindEnabled ? 'true' : 'false'});true;`
      );
    }

    if (
      webViewReadyRef.current &&
      prevManualNitro !== profile.settings.manualNitro
    ) {
      setNitroPressed(false);
      postToEngine(
        {
          type: 'SET_MANUAL_NITRO',
          enabled: profile.settings.manualNitro,
        },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setManualNitro(${
          profile.settings.manualNitro ? 'true' : 'false'
        });true;`
      );
    }

    const nextCrashPhoto = profile.settings.crashPhotoEnabled !== false;
    if (webViewReadyRef.current && prevCrashPhoto !== nextCrashPhoto) {
      postToEngine(
        {
          type: 'SET_CRASH_PHOTO',
          enabled: nextCrashPhoto,
        },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setCrashPhotoEnabled(${
          nextCrashPhoto ? 'true' : 'false'
        });true;`
      );
    }

    const nextGhostEnabled = profile.settings.ghostCarEnabled !== false;
    if (webViewReadyRef.current && prevGhostEnabled !== nextGhostEnabled) {
      postToEngine(
        {
          type: 'SET_GHOST_ENABLED',
          enabled: nextGhostEnabled,
        },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setGhostEnabled(${
          nextGhostEnabled ? 'true' : 'false'
        });true;`
      );
    }

    if (webViewReadyRef.current) {
      const hasFullMissionReward =
        getDailyMissionRewardStatus(profile).hasFullReward;
      postToEngine(
        {
          type: 'SET_MISSION_FULL_REWARD',
          available: hasFullMissionReward,
        },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setMissionFullReward(${
          hasFullMissionReward ? 'true' : 'false'
        });true;`
      );
    }
  }, [profile, postToEngine]);

  const bankCurrentRunIfNeeded = useCallback(
    (
      completedMissionId?: MissionId,
      deliveredMelons: number = 0,
      runMeta?: {
        ghostSamples?: GhostSample[];
        smoothLandings?: number;
        crashReason?: GameOverReason;
      }
    ): {
      nextProfile: SavedProfile;
      isNewRecord: boolean;
    } => {
      if (runCommittedRef.current) {
        return { nextProfile: profileRef.current, isNewRecord: false };
      }

      const cur = profileRef.current;
      const isTD = Boolean(testDriveRef.current);
      const actMapId = testDriveRef.current?.mapId ?? cur.selectedMapId;
      const prevBest = cur.bestDistanceByMap[actMapId] ?? 0;
      const { distance, runCoins, runBlackGold } = latestRunMetricsRef.current;
      const deltaCoins = Math.max(0, runCoins - bankedCoinsRef.current);
      const deltaBG = Math.max(0, runBlackGold - bankedBlackGoldRef.current);

      if (
        distance > 0 ||
        deltaCoins > 0 ||
        deltaBG > 0 ||
        Boolean(completedMissionId) ||
        deliveredMelons > 0 ||
        Boolean(runMeta?.crashReason) ||
        (!isTD && !activeMissionRef.current && distance > prevBest)
      ) {
        runCommittedRef.current = true;
        bankedCoinsRef.current = runCoins;
        bankedBlackGoldRef.current = runBlackGold;
        const result = onCommitRun(
          distance,
          deltaCoins,
          deltaBG,
          isTD,
          completedMissionId,
          deliveredMelons,
          runMeta
        );
        profileRef.current = result.nextProfile;
        return result;
      }

      return { nextProfile: cur, isNewRecord: false };
    },
    [onCommitRun]
  );

  const pushControlsImmediate = useCallback(
    (nextThrottle: 0 | 1, nextBrake: 0 | 1) => {
      if (
        controlsRef.current.throttle === nextThrottle &&
        controlsRef.current.brake === nextBrake
      ) {
        return;
      }
      controlsRef.current = { throttle: nextThrottle, brake: nextBrake };
      postToEngine(
        { type: 'SET_CONTROLS', throttle: nextThrottle, brake: nextBrake },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setControls(${nextThrottle},${nextBrake});true;`
      );
    },
    [postToEngine]
  );

  const setBrakePedal = useCallback(
    (pressed: boolean) => {
      pushControlsImmediate(controlsRef.current.throttle, pressed ? 1 : 0);
      setBrakeActive(pressed);
    },
    [pushControlsImmediate]
  );

  const setThrottlePedal = useCallback(
    (pressed: boolean) => {
      pushControlsImmediate(pressed ? 1 : 0, controlsRef.current.brake);
      setThrottleActive(pressed);
    },
    [pushControlsImmediate]
  );

  const setNitroPedal = useCallback(
    (pressed: boolean) => {
      setNitroPressed(pressed);
      postToEngine(
        { type: 'SET_NITRO', active: pressed ? 1 : 0 },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setNitro(${pressed ? 1 : 0});true;`
      );
    },
    [postToEngine]
  );

  const handleRestart = useCallback(() => {
    const { nextProfile } = bankCurrentRunIfNeeded();
    runCommittedRef.current = false;
    bankedCoinsRef.current = 0;
    bankedBlackGoldRef.current = 0;
    latestRunMetricsRef.current = { distance: 0, runCoins: 0, runBlackGold: 0 };
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    setNitroPressed(false);

    const isTD = Boolean(testDriveRef.current);
    const activeMis = activeMissionRef.current;
    const actMapId = testDriveRef.current?.mapId ?? nextProfile.selectedMapId;
    const mapBest =
      isTD || activeMis ? 0 : (nextProfile.bestDistanceByMap[actMapId] ?? 0);
    setUiState((prev) => ({
      ...prev,
      isGameOver: false,
      gameOverReason: null,
      bazaarCheckpoint: null,
      missionTitle: undefined,
      missionSubtitle: undefined,
      missionHud:
        activeMis === 'mission_watermelon'
          ? {
              missionId: 'mission_watermelon',
              melonsLeft: 10,
              melonsMax: 10,
              targetDistance: 500,
              bazaarMultiplier: 1.0,
            }
          : activeMis === 'mission_wedding'
            ? {
                missionId: 'mission_wedding',
                convoyDistance: 95,
                festivity: 0,
                inConvoyZone: true,
              }
            : undefined,
      isNewRecord: false,
      canRevive: !activeMis,
      snapshotUri: null,
      distance: 0,
      bestDistance: nextProfile.bestDistanceByMap[actMapId] ?? 0,
      speed: 0,
      fuel: 100,
      runCoins: 0,
      runBlackGold: 0,
      totalBlackGold: nextProfile.blackGold,
      coinBreakdown: undefined,
      totalCoins: nextProfile.totalCoins,
      isAirborne: false,
      turboRemaining: 0,
      nitroCharge: 0,
      nitroActive: false,
      windPhase: 'CALM',
      windStrength: 0,
      inMud: false,
      inSnow: false,
    }));

    setIsPaused(false);
    setCoinCombo(0);
    if (coinComboTimerRef.current) {
      clearTimeout(coinComboTimerRef.current);
      coinComboTimerRef.current = null;
    }

    const nextMissionFull =
      getDailyMissionRewardStatus(nextProfile).hasFullReward;
    postToEngine(
      { type: 'SET_MISSION_FULL_REWARD', available: nextMissionFull },
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setMissionFullReward(${
        nextMissionFull ? 'true' : 'false'
      });true;`
    );
    postToEngine(
      { type: 'RESTART', bestDistance: mapBest },
      `window.__YOXUS_BRIDGE__&&(window.__YOXUS_BRIDGE__.setPaused(false),window.__YOXUS_BRIDGE__.restart(${mapBest}));true;`
    );
  }, [bankCurrentRunIfNeeded, postToEngine]);

  const handleRevive = useCallback(() => {
    if (!onSpendBlackGold(3)) return;
    runCommittedRef.current = false;
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    setNitroPressed(false);
    setUiState((prev) => ({
      ...prev,
      isGameOver: false,
      gameOverReason: null,
      canRevive: false,
      snapshotUri: null,
      fuel: Math.max(prev.fuel, 60),
      totalBlackGold: Math.max(0, prev.totalBlackGold - 3),
    }));
    postToEngine(
      { type: 'REVIVE' },
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.revive();true;`
    );
  }, [onSpendBlackGold, postToEngine]);

  const handleSetPaused = useCallback(
    (paused: boolean) => {
      setIsPaused(paused);
      if (paused) {
        controlsRef.current = { throttle: 0, brake: 0 };
        setBrakeActive(false);
        setThrottleActive(false);
        setNitroPressed(false);
      }
      postToEngine(
        { type: 'SET_PAUSED', paused },
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setPaused(${paused ? 'true' : 'false'});true;`
      );
    },
    [postToEngine]
  );

  const handleCameraShutter = useCallback(() => {
    if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    postToEngine(
      { type: 'TRIGGER_CAMERA_SHUTTER' },
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.triggerCameraShutter();true;`
    );
  }, [postToEngine]);

  const handleOpenGaragePress = useCallback(() => {
    setIsPaused(false);
    bankCurrentRunIfNeeded();
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    setNitroPressed(false);
    onOpenGarage();
  }, [bankCurrentRunIfNeeded, onOpenGarage]);

  const handleReturnHomePress = useCallback(() => {
    setIsPaused(false);
    bankCurrentRunIfNeeded();
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    setNitroPressed(false);
    onReturnHome();
  }, [bankCurrentRunIfNeeded, onReturnHome]);

  const handleToggleDebugFps = useCallback(() => {
    setUiState((prev) => ({ ...prev, showDebugFps: !prev.showDebugFps }));
  }, []);

  const triggerGameOverHaptic = useCallback((reason: GameOverReason) => {
    if (!profileRef.current.settings.hapticsEnabled) return;
    if (reason === 'CRASH') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {}
      );
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
    }
  }, []);

  const processEngineMessage = useCallback(
    (raw: string) => {
      if (!raw) return;

      let parsed: WebViewToRNMessage;
      try {
        parsed = JSON.parse(raw) as WebViewToRNMessage;
      } catch {
        return;
      }

      if (parsed.type === 'KEY_ACTION') {
        if (parsed.payload.action === 'RESTART') {
          handleRestart();
        } else if (parsed.payload.action === 'PAUSE_TOGGLE') {
          handleSetPaused(!isPausedRef.current);
        }
        return;
      }

      if (parsed.type === 'READY') {
        webViewReadyRef.current = true;
        setUiState((prev) => ({ ...prev, isReady: true }));
        return;
      }

      if (parsed.type === 'HUD_UPDATE') {
        const p = parsed.payload;
        if (!runCommittedRef.current) {
          latestRunMetricsRef.current = {
            ...latestRunMetricsRef.current,
            distance: Math.max(p.distance, p.maxDistance),
            runCoins: p.runCoins,
          };
        }

        setUiState((prev) => {
          if (prev.isGameOver) return { ...prev, fps: p.fps };
          return {
            ...prev,
            distance: p.distance,
            bestDistance: Math.max(prev.bestDistance, p.maxDistance),
            speed: p.speed,
            fuel: p.fuel,
            runCoins: p.runCoins,
            isAirborne: p.isAirborne,
            turboRemaining: p.turboRemaining,
            nitroCharge: p.nitroCharge ?? prev.nitroCharge,
            nitroActive: p.nitroActive ?? false,
            windPhase: p.windPhase,
            windStrength: p.windStrength,
            inMud: p.inMud,
            inSnow: p.inSnow,
            fps: p.fps,
            missionHud: p.missionHud ?? prev.missionHud,
          };
        });
        return;
      }

      if (parsed.type === 'PICKUP') {
        const { kind, runCoins, fuel } = parsed.payload;
        latestRunMetricsRef.current.runCoins = runCoins;

        if (kind === 'BLACK_GOLD') {
          const nextRunBG = parsed.payload.runBlackGold;
          latestRunMetricsRef.current.runBlackGold = nextRunBG;
          if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          }
          setUiState((prev) =>
            prev.isGameOver
              ? prev
              : { ...prev, runBlackGold: nextRunBG, runCoins, fuel }
          );
          return;
        }

        if (kind === 'COIN') {
          const coinAmt = parsed.payload.amount;
          setCoinCombo((prev) => prev + coinAmt);
          if (coinComboTimerRef.current) clearTimeout(coinComboTimerRef.current);
          coinComboTimerRef.current = setTimeout(() => {
            setCoinCombo(0);
            coinComboTimerRef.current = null;
          }, 1300);
        }

        if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
          if (kind === 'FUEL') {
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          } else if (kind === 'TURBO') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
              () => {}
            );
          } else {
            const now = Date.now();
            if (now - lastCoinHapticMsRef.current >= 90) {
              lastCoinHapticMsRef.current = now;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {}
              );
            }
          }
        }

        const turboDur = kind === 'TURBO' ? parsed.payload.duration : undefined;
        const nextNitroCharge =
          kind === 'TURBO' ? parsed.payload.nitroCharge : undefined;
        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : {
                ...prev,
                runCoins,
                fuel,
                turboRemaining:
                  turboDur !== undefined ? turboDur : prev.turboRemaining,
                nitroCharge:
                  nextNitroCharge !== undefined
                    ? nextNitroCharge
                    : prev.nitroCharge,
              }
        );
        return;
      }

      if (parsed.type === 'STUNT') {
        const { stunt, runCoins, nitroCharge } = parsed.payload;
        latestRunMetricsRef.current.runCoins = runCoins;
        if (stunt === 'SALTO') {
          onRecordDailyProgress('flips', 1);
        }
        if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {}
          );
        }
        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : {
                ...prev,
                runCoins,
                nitroCharge:
                  typeof nitroCharge === 'number'
                    ? nitroCharge
                    : prev.nitroCharge,
              }
        );
        return;
      }

      if (parsed.type === 'RADAR') {
        const { runCoins } = parsed.payload;
        latestRunMetricsRef.current.runCoins = runCoins;
        onRecordDailyProgress('radars', 1);
        if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {}
          );
        }
        setUiState((prev) => (prev.isGameOver ? prev : { ...prev, runCoins }));
        return;
      }

      if (parsed.type === 'MILESTONE') {
        const { runCoins, runBlackGold } = parsed.payload;
        latestRunMetricsRef.current.runCoins = runCoins;
        if (typeof runBlackGold === 'number') {
          latestRunMetricsRef.current.runBlackGold = runBlackGold;
        }
        if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});
        }
        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : {
                ...prev,
                runCoins,
                runBlackGold:
                  typeof runBlackGold === 'number'
                    ? runBlackGold
                    : prev.runBlackGold,
              }
        );
        return;
      }

      if (parsed.type === 'BAZAAR_CHECKPOINT') {
        controlsRef.current = { throttle: 0, brake: 0 };
        setBrakeActive(false);
        setThrottleActive(false);
        setNitroPressed(false);
        if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});
        }
        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : { ...prev, bazaarCheckpoint: parsed.payload }
        );
        return;
      }

      if (parsed.type === 'GAME_OVER') {
        const {
          reason,
          distance,
          maxDistance,
          runCoins,
          runBlackGold,
          coinBreakdown,
          snapshotUri,
          missionId,
          missionTitle,
          missionSubtitle,
          deliveredMelons,
          ghostSamples,
          smoothLandings,
        } = parsed.payload;
        const bestRunDist = Math.max(distance, maxDistance);
        const finalRunBG = runBlackGold ?? latestRunMetricsRef.current.runBlackGold;
        latestRunMetricsRef.current = {
          distance: bestRunDist,
          runCoins,
          runBlackGold: finalRunBG,
        };
        setNitroPressed(false);

        const completedMissionId =
          reason === 'MISSION_COMPLETE'
            ? (missionId ?? activeMissionRef.current ?? undefined)
            : undefined;
        const committed = bankCurrentRunIfNeeded(
          completedMissionId,
          deliveredMelons ?? 0,
          {
            ghostSamples,
            smoothLandings,
            crashReason: reason,
          }
        );
        const nextProfile = committed.nextProfile;
        const isNewRecord = committed.isNewRecord;

        if (Platform.OS !== 'web') {
          triggerGameOverHaptic(reason);
        }

        const actMapId =
          testDriveRef.current?.mapId ?? nextProfile.selectedMapId;
        const mapBest = Math.max(
          nextProfile.bestDistanceByMap[actMapId] ?? 0,
          bestRunDist
        );

        setUiState((prev) => ({
          ...prev,
          isGameOver: true,
          bazaarCheckpoint: null,
          gameOverReason: reason,
          missionTitle: missionTitle ?? prev.missionTitle,
          missionSubtitle: missionSubtitle ?? prev.missionSubtitle,
          canRevive:
            reason === 'MISSION_COMPLETE' || reason === 'MISSION_FAILED'
              ? false
              : prev.canRevive,
          isNewRecord: prev.isGameOver ? prev.isNewRecord : isNewRecord,
          snapshotUri: snapshotUri ?? prev.snapshotUri,
          selectedPlate: nextProfile.selectedPlate,
          distance: prev.isGameOver ? prev.distance : bestRunDist,
          bestDistance: Math.max(prev.bestDistance, mapBest),
          runCoins,
          runBlackGold: finalRunBG,
          totalBlackGold: nextProfile.blackGold,
          coinBreakdown: coinBreakdown ?? prev.coinBreakdown,
          totalCoins: nextProfile.totalCoins,
          speed: 0,
          fuel: reason === 'OUT_OF_FUEL' ? 0 : prev.fuel,
          turboRemaining: 0,
          nitroCharge: 0,
          nitroActive: false,
          inMud: false,
          inSnow: false,
          isAirborne: false,
        }));
      }
    },
    [
      bankCurrentRunIfNeeded,
      handleRestart,
      handleSetPaused,
      onRecordDailyProgress,
      triggerGameOverHaptic,
    ]
  );

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      processEngineMessage(event.nativeEvent.data);
    },
    [processEngineMessage]
  );

  // Web iframe message bridge + parent-window PC keyboard controls + audio unlock
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const onWindowMessage = (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        processEngineMessage(event.data);
      }
    };

    const keysDown: Record<string, boolean> = {};
    const syncKeys = () => {
      const th: 0 | 1 = keysDown.ArrowRight || keysDown.KeyD ? 1 : 0;
      const br: 0 | 1 = keysDown.ArrowLeft || keysDown.KeyA ? 1 : 0;
      const ni = Boolean(
        keysDown.Space || keysDown.ShiftLeft || keysDown.ShiftRight
      );
      pushControlsImmediate(th, br);
      setThrottleActive(th === 1);
      setBrakeActive(br === 1);
      setNitroPedal(ni);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      postToEngine({ type: 'UNLOCK_AUDIO' }, '');
      const code = e.code;
      if (
        code === 'ArrowRight' ||
        code === 'KeyD' ||
        code === 'ArrowLeft' ||
        code === 'KeyA' ||
        code === 'Space' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        e.preventDefault();
        if (!keysDown[code]) {
          keysDown[code] = true;
          syncKeys();
        }
      } else if (code === 'KeyR' && !e.repeat) {
        e.preventDefault();
        handleRestart();
      } else if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
        e.preventDefault();
        handleSetPaused(!isPausedRef.current);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (keysDown[code]) {
        keysDown[code] = false;
        syncKeys();
      }
    };

    const onBlur = () => {
      Object.keys(keysDown).forEach((k) => {
        keysDown[k] = false;
      });
      pushControlsImmediate(0, 0);
      setThrottleActive(false);
      setBrakeActive(false);
      setNitroPedal(false);
    };

    const onPointerDown = () => {
      postToEngine({ type: 'UNLOCK_AUDIO' }, '');
    };

    window.addEventListener('message', onWindowMessage);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    // Auto-focus game iframe on mount for instant PC keyboard play
    const focusTimer = setTimeout(() => {
      iframeRef.current?.focus?.();
    }, 60);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('message', onWindowMessage);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [
    handleRestart,
    handleSetPaused,
    postToEngine,
    processEngineMessage,
    pushControlsImmediate,
    setNitroPedal,
  ]);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) {
          void doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        }
      } else if (rootEl.requestFullscreen) {
        void rootEl.requestFullscreen().catch(() => {});
      } else if (rootEl.webkitRequestFullscreen) {
        rootEl.webkitRequestFullscreen();
      }
    } catch {
      // Graceful fallback on browsers that disallow Fullscreen API
    }
  }, []);

  const webContextMenuGuard =
    Platform.OS === 'web'
      ? ({
          onContextMenu: (e: { preventDefault?: () => void }) => {
            e?.preventDefault?.();
          },
        } as Record<string, unknown>)
      : {};

  const horizontalInset = Math.max(insets.left, insets.right, 12);
  const bottomInset = Math.max(insets.bottom, 8);
  const nitroPercent = Math.max(0, Math.min(100, Math.round(uiState.nitroCharge)));
  const nitroHasCharge = nitroPercent > 0;
  const nitroReadyToPulse = nitroPercent >= 45 && !uiState.isGameOver && !isPaused;
  const nitroFiring = (nitroPressed && nitroHasCharge) || uiState.nitroActive;

  const nitroPulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!nitroReadyToPulse) {
      nitroPulse.stopAnimation();
      nitroPulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(nitroPulse, {
          toValue: 1,
          duration: 680,
          useNativeDriver: true,
        }),
        Animated.timing(nitroPulse, {
          toValue: 0,
          duration: 680,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [nitroReadyToPulse, nitroPulse]);

  const nitroRingScale = nitroPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1.0, 1.18],
  });
  const nitroRingOpacity = nitroPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 0.12],
  });

  const handleBazaarSell = useCallback(() => {
    setUiState((prev) => ({ ...prev, bazaarCheckpoint: null }));
    postToEngine(
      { type: 'BAZAAR_SELL' },
      'window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.sellAtBazaar();true;'
    );
  }, [postToEngine]);

  const handleBazaarContinue = useCallback(() => {
    setUiState((prev) => ({ ...prev, bazaarCheckpoint: null }));
    postToEngine(
      { type: 'BAZAAR_CONTINUE' },
      'window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.continueFromBazaar();true;'
    );
    if (Platform.OS === 'web') {
      iframeRef.current?.focus?.();
    }
  }, [postToEngine]);

  // Non-intrusive 30-second First-Run Onboarding (Steps 1: Gas, 2: Brake/Air, 3: Çay Nitro)
  const [tutorialSeenAir, setTutorialSeenAir] = useState(false);
  const [tutorialNitroUsed, setTutorialNitroUsed] = useState(false);

  useEffect(() => {
    if (!profile.tutorialCompleted && uiState.isAirborne && !tutorialSeenAir) {
      setTutorialSeenAir(true);
    }
  }, [profile.tutorialCompleted, uiState.isAirborne, tutorialSeenAir]);

  useEffect(() => {
    if (!profile.tutorialCompleted && uiState.nitroActive && !tutorialNitroUsed) {
      setTutorialNitroUsed(true);
      onCompleteTutorial();
    }
  }, [
    profile.tutorialCompleted,
    uiState.nitroActive,
    tutorialNitroUsed,
    onCompleteTutorial,
  ]);

  useEffect(() => {
    if (!profile.tutorialCompleted && uiState.distance >= 260) {
      onCompleteTutorial();
    }
  }, [profile.tutorialCompleted, uiState.distance, onCompleteTutorial]);

  const showOnboarding =
    !profile.tutorialCompleted &&
    uiState.isReady &&
    !uiState.isGameOver &&
    !isPaused &&
    !uiState.bazaarCheckpoint;

  const onboardingStep: 1 | 2 | 3 | null = !showOnboarding
    ? null
    : uiState.nitroCharge >= 45 && profile.settings.manualNitro && !tutorialNitroUsed
      ? 3
      : uiState.distance >= 40 || tutorialSeenAir
        ? uiState.distance < 115
          ? 2
          : null
        : 1;

  const onboardingText =
    onboardingStep === 1
      ? 'Sağ pedal: QAZ — irəli sür!'
      : onboardingStep === 2
        ? 'Sol pedal: TORMOZ — havada maşını tarazla!'
        : onboardingStep === 3
          ? '🔥 ÇAY NİTRO hazır! Yoxuşda basılı saxla!'
          : '';

  return (
    <View style={[styles.container, WEB_NO_SELECT_STYLE as object]}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={gameHtml}
          title="Yoxuş: Qafqaz Rallisi"
          tabIndex={0}
          onLoad={() => {
            iframeRef.current?.focus?.();
          }}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
            touchAction: 'none',
            outline: 'none',
          }}
        />
      ) : (
        <WebView<object>
          ref={webViewRef}
          source={{ html: gameHtml }}
          originWhitelist={['*']}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled={false}
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          setBuiltInZoomControls={false}
          setDisplayZoomControls={false}
          androidLayerType="hardware"
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          hideKeyboardAccessoryView
          onMessage={handleWebViewMessage}
        />
      )}

      {/* Non-intrusive live 30-second Onboarding Floating Pill */}
      {onboardingStep ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: bottomInset + 102,
            alignItems: 'center',
            zIndex: 35,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: 'rgba(10, 18, 34, 0.88)',
              borderColor:
                onboardingStep === 3
                  ? '#F59E0B'
                  : onboardingStep === 2
                    ? '#38BDF8'
                    : '#4ADE80',
              borderWidth: 1.5,
              borderRadius: 999,
              paddingLeft: 14,
              paddingRight: 8,
              paddingVertical: 6,
            }}
          >
            <Text
              style={{
                color: '#F8FAFC',
                fontSize: 12.5,
                fontWeight: '900',
              }}
            >
              {onboardingText}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Təlimi keç"
              onPress={onCompleteTutorial}
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                borderRadius: 999,
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Text
                style={{
                  color: '#CBD5E1',
                  fontSize: 11,
                  fontWeight: '900',
                }}
              >
                Keç ✕
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Compact Corner Metal Pedals + Optional Manual Çay Nitro Button */}
      {!uiState.isGameOver && !isPaused && !uiState.bazaarCheckpoint ? (
        <View
          pointerEvents="box-none"
          {...webContextMenuGuard}
          style={[
            styles.pedalsContainer,
            {
              paddingHorizontal: horizontalInset,
              paddingBottom: bottomInset,
            },
            WEB_NO_SELECT_STYLE as object,
          ]}
        >
          {/* Bottom-Left Controls: Brake Pedal (ƏYLƏC) + Ergonomic Left-Side Manual Çay Nitro */}
          <View pointerEvents="box-none" style={styles.rightControlsGroup}>
            <View
              accessible
              accessibilityRole="button"
              accessibilityLabel="ƏYLƏC"
              {...webContextMenuGuard}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={() => setBrakePedal(true)}
              onResponderRelease={() => setBrakePedal(false)}
              onResponderTerminate={() => setBrakePedal(false)}
              style={[
                styles.pedalHitArea,
                brakeActive && styles.pedalPressed,
                onboardingStep === 2 && {
                  borderWidth: 2.5,
                  borderColor: '#38BDF8',
                  borderRadius: 16,
                  backgroundColor: 'rgba(56, 189, 248, 0.18)',
                },
                WEB_NO_SELECT_STYLE as object,
              ]}
            >
              <Image
                source={UI_ASSETS.pedalBrake}
                pointerEvents="none"
                fadeDuration={0}
                resizeMode="contain"
                style={styles.brakePedalImage}
              />
            </View>

            {profile.settings.manualNitro ? (
              <View pointerEvents="box-none" style={{ alignItems: 'center', justifyContent: 'center' }}>
                {nitroReadyToPulse || onboardingStep === 3 ? (
                  <Animated.View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      width: 68,
                      height: 68,
                      borderRadius: 34,
                      borderWidth: 2.5,
                      borderColor: '#FDE047',
                      opacity: nitroRingOpacity,
                      transform: [{ scale: nitroRingScale }],
                    }}
                  />
                ) : null}
                <View
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel="Çay Nitro"
                  {...webContextMenuGuard}
                  onStartShouldSetResponder={() => true}
                  onMoveShouldSetResponder={() => true}
                  onResponderTerminationRequest={() => false}
                  onResponderGrant={() => setNitroPedal(true)}
                  onResponderRelease={() => setNitroPedal(false)}
                  onResponderTerminate={() => setNitroPedal(false)}
                  style={[
                    styles.nitroBtnOuter,
                    !nitroHasCharge && styles.nitroBtnEmpty,
                    nitroHasCharge && styles.nitroBtnReady,
                    nitroFiring && styles.nitroBtnFiring,
                    onboardingStep === 3 && {
                      borderColor: '#FDE047',
                      borderWidth: 2.8,
                    },
                    WEB_NO_SELECT_STYLE as object,
                  ]}
                >
                  <View pointerEvents="none" style={styles.nitroFillClip}>
                    <View
                      style={[
                        styles.nitroLiquidFill,
                        {
                          height: `${nitroPercent}%`,
                          backgroundColor: nitroFiring
                            ? 'rgba(251, 146, 60, 0.72)'
                            : 'rgba(245, 158, 11, 0.44)',
                        },
                      ]}
                    />
                  </View>
                  <Image
                    source={UI_ASSETS.pickupArmudu}
                    pointerEvents="none"
                    fadeDuration={0}
                    resizeMode="contain"
                    style={styles.nitroIcon}
                  />
                  <View pointerEvents="none" style={styles.nitroBadge}>
                    <Text style={styles.nitroBadgeText}>
                      {nitroHasCharge ? `${nitroPercent}%` : 'ÇAY'}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </View>

          {/* Bottom-Right Gas Pedal: QAZ */}
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel="QAZ"
            {...webContextMenuGuard}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={() => setThrottlePedal(true)}
            onResponderRelease={() => setThrottlePedal(false)}
            onResponderTerminate={() => setThrottlePedal(false)}
            style={[
              styles.pedalHitArea,
              throttleActive && styles.pedalPressed,
              onboardingStep === 1 && {
                borderWidth: 2.5,
                borderColor: '#4ADE80',
                borderRadius: 16,
                backgroundColor: 'rgba(74, 222, 128, 0.18)',
              },
              WEB_NO_SELECT_STYLE as object,
            ]}
          >
            <Image
              source={UI_ASSETS.pedalGas}
              pointerEvents="none"
              fadeDuration={0}
              resizeMode="contain"
              style={styles.gasPedalImage}
            />
          </View>
        </View>
      ) : null}

      <GameHud
        uiState={{ ...uiState, selectedPlate: profile.selectedPlate }}
        isPaused={isPaused}
        isFullscreen={isFullscreen}
        showPhotoButton={Boolean(profile.settings.showPhotoButton)}
        coinCombo={coinCombo}
        topInset={insets.top}
        horizontalInset={horizontalInset}
        onSetPaused={handleSetPaused}
        onCameraShutter={handleCameraShutter}
        onToggleFullscreen={handleToggleFullscreen}
        onRevive={handleRevive}
        onBazaarSell={handleBazaarSell}
        onBazaarContinue={handleBazaarContinue}
        onRestart={handleRestart}
        onOpenGarage={handleOpenGaragePress}
        onOpenSettings={onOpenSettings}
        onOpenStats={onOpenStats}
        onReturnHome={handleReturnHomePress}
        onToggleSound={onToggleSound}
        onToggleDebugFps={handleToggleDebugFps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#10192E',
  },
  webview: {
    flex: 1,
    backgroundColor: '#10192E',
  },
  pedalsContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  rightControlsGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  pedalHitArea: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    padding: 4,
    opacity: 0.88,
  },
  pedalPressed: {
    opacity: 1,
    transform: [{ scale: 0.9 }, { translateY: 5 }],
  },
  brakePedalImage: {
    width: 108,
    height: 82,
  },
  gasPedalImage: {
    width: 82,
    height: 108,
  },
  nitroBtnOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 2.5,
    borderColor: 'rgba(148, 163, 184, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  nitroBtnEmpty: {
    opacity: 0.46,
  },
  nitroBtnReady: {
    opacity: 0.92,
    borderColor: '#F59E0B',
  },
  nitroBtnFiring: {
    opacity: 1,
    borderColor: '#FEF08A',
    backgroundColor: 'rgba(124, 45, 18, 0.9)',
    transform: [{ scale: 0.92 }],
  },
  nitroFillClip: {
    position: 'absolute',
    top: 2,
    right: 2,
    bottom: 2,
    left: 2,
    borderRadius: 30,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  nitroLiquidFill: {
    width: '100%',
  },
  nitroIcon: {
    width: 34,
    height: 34,
    marginBottom: 6,
  },
  nitroBadge: {
    position: 'absolute',
    bottom: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
  },
  nitroBadgeText: {
    color: '#FDE68A',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
