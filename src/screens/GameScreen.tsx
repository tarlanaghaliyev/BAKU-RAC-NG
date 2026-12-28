import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { NavigationBar } from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { GameHud } from '../components/GameHud';
import { GarageModal } from '../components/GarageModal';
import { getMapById } from '../data/maps';
import {
  MAX_UPGRADE_LEVEL,
  computeUpgradedVehicleStats,
  getUpgradeCost,
  getVehicleById,
} from '../data/vehicles';
import { GAME_HTML } from '../game/gameHtml';
import type {
  GameOverReason,
  GameUiState,
  LicensePlateId,
  MapId,
  RunSimulationConfig,
  SavedProfile,
  UpgradeKey,
  VehicleControlInput,
  VehicleId,
  WebViewToRNMessage,
} from '../types/game';
import {
  createDefaultProfile,
  loadSavedProfile,
  saveProfile,
} from '../utils/storage';

function buildRunConfig(profile: SavedProfile): RunSimulationConfig {
  const upgrades = profile.upgradesByVehicle[profile.selectedVehicleId];
  const map = getMapById(profile.selectedMapId);
  return {
    vehicleId: profile.selectedVehicleId,
    mapId: profile.selectedMapId,
    licensePlate: profile.selectedPlate,
    soundMuted: profile.soundMuted,
    upgrades,
    stats: computeUpgradedVehicleStats(profile.selectedVehicleId, upgrades),
    hasXezriWind: map.hasXezriWind,
    hasMudPatches: map.hasMudPatches,
  };
}

const DEFAULT_PROFILE = createDefaultProfile();

const INITIAL_UI_STATE: GameUiState = {
  isReady: false,
  isGameOver: false,
  gameOverReason: null,
  isNewRecord: false,
  distance: 0,
  bestDistance: 0,
  speed: 0,
  fuel: 100,
  runCoins: 0,
  totalCoins: 0,
  isAirborne: false,
  turboRemaining: 0,
  windPhase: 'CALM',
  windStrength: 0,
  inMud: false,
  soundMuted: DEFAULT_PROFILE.soundMuted,
  selectedPlate: DEFAULT_PROFILE.selectedPlate,
  activeVehicleName: getVehicleById(DEFAULT_PROFILE.selectedVehicleId).name,
  activeMapName: getMapById(DEFAULT_PROFILE.selectedMapId).name,
  fps: 60,
  showDebugFps: false,
};

/**
 * Fullscreen landscape-locked WebView host with Phase 3B Garage (4 vehicles,
 * 4 maps, license plates), offline Web Audio SFX sync, haptics, and multi-touch pedals.
 */
export const GameScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<object>>(null);

  const controlsRef = useRef<VehicleControlInput>({
    throttle: 0,
    brake: 0,
  });

  const profileRef = useRef<SavedProfile>(DEFAULT_PROFILE);
  const webViewReadyRef = useRef(false);
  const latestRunMetricsRef = useRef<{ distance: number; runCoins: number }>({
    distance: 0,
    runCoins: 0,
  });
  const runCommittedRef = useRef(false);
  const lastCoinHapticMsRef = useRef(0);

  const [profile, setProfile] = useState<SavedProfile>(DEFAULT_PROFILE);
  const [garageOpen, setGarageOpen] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [throttleActive, setThrottleActive] = useState(false);
  const [uiState, setUiState] = useState<GameUiState>(INITIAL_UI_STATE);

  const injectConfigAndRestart = useCallback((nextProfile: SavedProfile) => {
    const config = buildRunConfig(nextProfile);
    const payloadJson = JSON.stringify(config);
    webViewRef.current?.injectJavaScript(
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.configureAndRestart(${payloadJson});true;`
    );
  }, []);

  const injectPaused = useCallback((paused: boolean) => {
    webViewRef.current?.injectJavaScript(
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setPaused(${paused ? 'true' : 'false'});true;`
    );
  }, []);

  const injectMuted = useCallback((muted: boolean) => {
    webViewRef.current?.injectJavaScript(
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setMuted(${muted ? 'true' : 'false'});true;`
    );
  }, []);

  useEffect(() => {
    let mounted = true;

    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => {
        if (!mounted) return;
      }
    );

    if (Platform.OS === 'android') {
      try {
        NavigationBar.setHidden(true);
      } catch {
        // Ignore on unsupported environments
      }
    }

    loadSavedProfile().then((loaded) => {
      if (!mounted) return;
      profileRef.current = loaded;
      setProfile(loaded);

      const mapBest = loaded.bestDistanceByMap[loaded.selectedMapId] ?? 0;
      setUiState((prev) => ({
        ...prev,
        totalCoins: loaded.totalCoins,
        bestDistance: Math.max(mapBest, prev.distance),
        soundMuted: loaded.soundMuted,
        selectedPlate: loaded.selectedPlate,
        activeVehicleName: getVehicleById(loaded.selectedVehicleId).name,
        activeMapName: getMapById(loaded.selectedMapId).name,
      }));

      if (webViewReadyRef.current) {
        injectConfigAndRestart(loaded);
      }
    });

    return () => {
      mounted = false;
    };
  }, [injectConfigAndRestart]);

  const commitRunProgress = useCallback(
    (
      finalDistance: number,
      finalRunCoins: number
    ): {
      nextProfile: SavedProfile;
      isNewRecord: boolean;
    } => {
      if (runCommittedRef.current) {
        return {
          nextProfile: profileRef.current,
          isNewRecord: false,
        };
      }
      runCommittedRef.current = true;

      const cur = profileRef.current;
      const mapId = cur.selectedMapId;
      const prevBest = cur.bestDistanceByMap[mapId] ?? 0;
      const isNewRecord = finalDistance > prevBest && finalDistance > 0;

      const nextProfile: SavedProfile = {
        ...cur,
        totalCoins: cur.totalCoins + Math.max(0, finalRunCoins),
        bestDistanceByMap: {
          ...cur.bestDistanceByMap,
          [mapId]: Math.max(prevBest, finalDistance),
        },
      };

      profileRef.current = nextProfile;
      setProfile(nextProfile);
      void saveProfile(nextProfile);

      return { nextProfile, isNewRecord };
    },
    []
  );

  const pushControlsImmediate = useCallback(
    (nextThrottle: 0 | 1, nextBrake: 0 | 1) => {
      if (
        controlsRef.current.throttle === nextThrottle &&
        controlsRef.current.brake === nextBrake
      ) {
        return;
      }
      controlsRef.current = {
        throttle: nextThrottle,
        brake: nextBrake,
      };
      webViewRef.current?.injectJavaScript(
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setControls(${nextThrottle},${nextBrake});true;`
      );
    },
    []
  );

  const setBrakePedal = useCallback(
    (pressed: boolean) => {
      const nextBrake: 0 | 1 = pressed ? 1 : 0;
      pushControlsImmediate(controlsRef.current.throttle, nextBrake);
      setBrakeActive(pressed);
    },
    [pushControlsImmediate]
  );

  const setThrottlePedal = useCallback(
    (pressed: boolean) => {
      const nextThrottle: 0 | 1 = pressed ? 1 : 0;
      pushControlsImmediate(nextThrottle, controlsRef.current.brake);
      setThrottleActive(pressed);
    },
    [pushControlsImmediate]
  );

  const startFreshRun = useCallback(
    (targetProfile: SavedProfile) => {
      runCommittedRef.current = false;
      latestRunMetricsRef.current = { distance: 0, runCoins: 0 };
      controlsRef.current = { throttle: 0, brake: 0 };
      setBrakeActive(false);
      setThrottleActive(false);
      setGarageOpen(false);

      const mapBest = targetProfile.bestDistanceByMap[targetProfile.selectedMapId] ?? 0;
      setUiState((prev) => ({
        ...prev,
        isGameOver: false,
        gameOverReason: null,
        isNewRecord: false,
        distance: 0,
        bestDistance: mapBest,
        speed: 0,
        fuel: 100,
        runCoins: 0,
        totalCoins: targetProfile.totalCoins,
        isAirborne: false,
        turboRemaining: 0,
        windPhase: 'CALM',
        windStrength: 0,
        inMud: false,
        soundMuted: targetProfile.soundMuted,
        selectedPlate: targetProfile.selectedPlate,
        activeVehicleName: getVehicleById(targetProfile.selectedVehicleId).name,
        activeMapName: getMapById(targetProfile.selectedMapId).name,
      }));

      injectConfigAndRestart(targetProfile);
    },
    [injectConfigAndRestart]
  );

  const handleRestart = useCallback(() => {
    let activeProfile = profileRef.current;
    if (
      !runCommittedRef.current &&
      (latestRunMetricsRef.current.runCoins > 0 ||
        latestRunMetricsRef.current.distance >
          (activeProfile.bestDistanceByMap[activeProfile.selectedMapId] ?? 0))
    ) {
      activeProfile = commitRunProgress(
        latestRunMetricsRef.current.distance,
        latestRunMetricsRef.current.runCoins
      ).nextProfile;
    }
    startFreshRun(activeProfile);
  }, [commitRunProgress, startFreshRun]);

  const handleOpenGarage = useCallback(() => {
    if (
      !runCommittedRef.current &&
      (latestRunMetricsRef.current.runCoins > 0 ||
        latestRunMetricsRef.current.distance >
          (profileRef.current.bestDistanceByMap[
            profileRef.current.selectedMapId
          ] ?? 0))
    ) {
      commitRunProgress(
        latestRunMetricsRef.current.distance,
        latestRunMetricsRef.current.runCoins
      );
    }

    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    injectPaused(true);
    setGarageOpen(true);
  }, [commitRunProgress, injectPaused]);

  const handleDriveFromGarage = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    startFreshRun(profileRef.current);
  }, [startFreshRun]);

  const handleToggleSound = useCallback(() => {
    const cur = profileRef.current;
    const nextMuted = !cur.soundMuted;
    const nextProfile: SavedProfile = {
      ...cur,
      soundMuted: nextMuted,
    };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setUiState((prev) => ({
      ...prev,
      soundMuted: nextMuted,
    }));
    injectMuted(nextMuted);
    void saveProfile(nextProfile);
    Haptics.selectionAsync().catch(() => {});
  }, [injectMuted]);

  const handleSelectPlate = useCallback((plate: LicensePlateId) => {
    const cur = profileRef.current;
    if (cur.selectedPlate === plate) return;
    const nextProfile: SavedProfile = {
      ...cur,
      selectedPlate: plate,
    };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setUiState((prev) => ({
      ...prev,
      selectedPlate: plate,
    }));
    void saveProfile(nextProfile);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    const cur = profileRef.current;
    const vehId = cur.selectedVehicleId;
    const curUpgrades = cur.upgradesByVehicle[vehId];
    const currentLv = curUpgrades[key];
    if (currentLv >= MAX_UPGRADE_LEVEL) return;

    const cost = getUpgradeCost(key, currentLv);
    if (cur.totalCoins < cost) return;

    const nextProfile: SavedProfile = {
      ...cur,
      totalCoins: cur.totalCoins - cost,
      upgradesByVehicle: {
        ...cur.upgradesByVehicle,
        [vehId]: {
          ...curUpgrades,
          [key]: currentLv + 1,
        },
      },
    };

    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setUiState((prev) => ({
      ...prev,
      totalCoins: nextProfile.totalCoins,
    }));
    void saveProfile(nextProfile);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  }, []);

  const handleSelectOrUnlockVehicle = useCallback((vehicleId: VehicleId) => {
    const cur = profileRef.current;
    const veh = getVehicleById(vehicleId);
    const unlocked = cur.unlockedVehicles.includes(vehicleId);

    if (unlocked) {
      if (cur.selectedVehicleId === vehicleId) return;
      const nextProfile: SavedProfile = {
        ...cur,
        selectedVehicleId: vehicleId,
      };
      profileRef.current = nextProfile;
      setProfile(nextProfile);
      void saveProfile(nextProfile);
      Haptics.selectionAsync().catch(() => {});
      return;
    }

    if (cur.totalCoins < veh.unlockCost) return;

    const nextProfile: SavedProfile = {
      ...cur,
      totalCoins: cur.totalCoins - veh.unlockCost,
      unlockedVehicles: [...cur.unlockedVehicles, vehicleId],
      selectedVehicleId: vehicleId,
    };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setUiState((prev) => ({
      ...prev,
      totalCoins: nextProfile.totalCoins,
    }));
    void saveProfile(nextProfile);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  }, []);

  const handleSelectOrUnlockMap = useCallback((mapId: MapId) => {
    const cur = profileRef.current;
    const map = getMapById(mapId);
    const unlocked = cur.unlockedMaps.includes(mapId);

    if (unlocked) {
      if (cur.selectedMapId === mapId) return;
      const nextProfile: SavedProfile = {
        ...cur,
        selectedMapId: mapId,
      };
      profileRef.current = nextProfile;
      setProfile(nextProfile);
      void saveProfile(nextProfile);
      Haptics.selectionAsync().catch(() => {});
      return;
    }

    if (cur.totalCoins < map.unlockCost) return;

    const nextProfile: SavedProfile = {
      ...cur,
      totalCoins: cur.totalCoins - map.unlockCost,
      unlockedMaps: [...cur.unlockedMaps, mapId],
      selectedMapId: mapId,
    };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setUiState((prev) => ({
      ...prev,
      totalCoins: nextProfile.totalCoins,
    }));
    void saveProfile(nextProfile);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  }, []);

  const handleToggleDebugFps = useCallback(() => {
    setUiState((prev) => ({
      ...prev,
      showDebugFps: !prev.showDebugFps,
    }));
  }, []);

  const triggerGameOverHaptic = useCallback((reason: GameOverReason) => {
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

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const raw = event.nativeEvent.data;
      if (!raw) return;

      let parsed: WebViewToRNMessage;
      try {
        parsed = JSON.parse(raw) as WebViewToRNMessage;
      } catch {
        return;
      }

      if (parsed.type === 'READY') {
        webViewReadyRef.current = true;
        setUiState((prev) => ({
          ...prev,
          isReady: true,
        }));
        injectConfigAndRestart(profileRef.current);
        return;
      }

      if (parsed.type === 'HUD_UPDATE') {
        const {
          distance,
          maxDistance,
          speed,
          fuel,
          runCoins,
          isAirborne,
          turboRemaining,
          windPhase,
          windStrength,
          inMud,
          fps,
        } = parsed.payload;

        if (!runCommittedRef.current) {
          latestRunMetricsRef.current = {
            distance: Math.max(distance, maxDistance),
            runCoins,
          };
        }

        setUiState((prev) => {
          if (prev.isGameOver) {
            return {
              ...prev,
              fps,
            };
          }
          return {
            ...prev,
            distance,
            bestDistance: Math.max(prev.bestDistance, maxDistance),
            speed,
            fuel,
            runCoins,
            isAirborne,
            turboRemaining,
            windPhase,
            windStrength,
            inMud,
            fps,
          };
        });
        return;
      }

      if (parsed.type === 'PICKUP') {
        const { kind, runCoins, fuel } = parsed.payload;
        latestRunMetricsRef.current.runCoins = runCoins;

        if (kind === 'FUEL') {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});
        } else if (kind === 'TURBO') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        } else {
          const now = Date.now();
          if (now - lastCoinHapticMsRef.current >= 90) {
            lastCoinHapticMsRef.current = now;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
              () => {}
            );
          }
        }

        const turboDur = kind === 'TURBO' ? parsed.payload.duration : undefined;
        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : {
                ...prev,
                runCoins,
                fuel,
                turboRemaining:
                  turboDur !== undefined ? turboDur : prev.turboRemaining,
              }
        );
        return;
      }

      if (parsed.type === 'STUNT') {
        const { runCoins } = parsed.payload;
        latestRunMetricsRef.current.runCoins = runCoins;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : {
                ...prev,
                runCoins,
              }
        );
        return;
      }

      if (parsed.type === 'GAME_OVER') {
        const { reason, distance, maxDistance, runCoins } = parsed.payload;
        const bestRunDist = Math.max(distance, maxDistance);
        latestRunMetricsRef.current = {
          distance: bestRunDist,
          runCoins,
        };

        const { nextProfile, isNewRecord } = commitRunProgress(
          bestRunDist,
          runCoins
        );
        triggerGameOverHaptic(reason);

        const mapBest =
          nextProfile.bestDistanceByMap[nextProfile.selectedMapId] ?? bestRunDist;

        setUiState((prev) => ({
          ...prev,
          isGameOver: true,
          gameOverReason: reason,
          isNewRecord: prev.isGameOver ? prev.isNewRecord : isNewRecord,
          distance: prev.isGameOver ? prev.distance : distance,
          bestDistance: mapBest,
          runCoins,
          totalCoins: nextProfile.totalCoins,
          speed: 0,
          fuel: reason === 'OUT_OF_FUEL' ? 0 : prev.fuel,
          turboRemaining: 0,
          inMud: false,
          isAirborne: false,
        }));
      }
    },
    [commitRunProgress, injectConfigAndRestart, triggerGameOverHaptic]
  );

  const horizontalInset = Math.max(insets.left, insets.right, 18);
  const bottomInset = Math.max(insets.bottom, 14);

  return (
    <View style={styles.container}>
      <WebView<object>
        ref={webViewRef}
        source={{ html: GAME_HTML }}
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

      {/* Thumb-Friendly Multi-Touch Pedals */}
      {!uiState.isGameOver && !garageOpen ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.pedalsContainer,
            {
              paddingHorizontal: horizontalInset,
              paddingBottom: bottomInset,
            },
          ]}
        >
          {/* Bottom-Left Brake / Reverse Pedal: ƏYLƏC */}
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel="ƏYLƏC"
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={() => setBrakePedal(true)}
            onResponderRelease={() => setBrakePedal(false)}
            onResponderTerminate={() => setBrakePedal(false)}
            style={[
              styles.pedalBase,
              styles.brakePedal,
              brakeActive && styles.brakePedalActive,
            ]}
          >
            <View style={styles.pedalGrooves}>
              <View style={styles.pedalGrooveLine} />
              <View style={styles.pedalGrooveLine} />
              <View style={styles.pedalGrooveLine} />
            </View>
            <Text
              style={[
                styles.pedalLabel,
                brakeActive && styles.pedalLabelActive,
              ]}
            >
              ƏYLƏC
            </Text>
          </View>

          {/* Bottom-Right Gas / Throttle Pedal: QAZ */}
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel="QAZ"
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={() => setThrottlePedal(true)}
            onResponderRelease={() => setThrottlePedal(false)}
            onResponderTerminate={() => setThrottlePedal(false)}
            style={[
              styles.pedalBase,
              styles.gasPedal,
              throttleActive && styles.gasPedalActive,
            ]}
          >
            <View style={styles.pedalGrooves}>
              <View style={styles.pedalGrooveLine} />
              <View style={styles.pedalGrooveLine} />
              <View style={styles.pedalGrooveLine} />
            </View>
            <Text
              style={[
                styles.pedalLabel,
                throttleActive && styles.pedalLabelActive,
              ]}
            >
              QAZ
            </Text>
          </View>
        </View>
      ) : null}

      {/* Phase 3B HUD & Game Over Modal */}
      {!garageOpen ? (
        <GameHud
          uiState={uiState}
          topInset={insets.top}
          horizontalInset={horizontalInset}
          onRestart={handleRestart}
          onOpenGarage={handleOpenGarage}
          onToggleSound={handleToggleSound}
          onToggleDebugFps={handleToggleDebugFps}
        />
      ) : null}

      {/* Landscape Qaraj (Garage) Overlay */}
      <GarageModal
        visible={garageOpen}
        profile={profile}
        topInset={insets.top}
        bottomInset={insets.bottom}
        horizontalInset={horizontalInset}
        onBuyUpgrade={handleBuyUpgrade}
        onSelectOrUnlockVehicle={handleSelectOrUnlockVehicle}
        onSelectOrUnlockMap={handleSelectOrUnlockMap}
        onSelectPlate={handleSelectPlate}
        onDrive={handleDriveFromGarage}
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
  pedalBase: {
    width: 128,
    height: 92,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  brakePedal: {
    backgroundColor: 'rgba(18, 24, 36, 0.78)',
    borderColor: 'rgba(229, 83, 75, 0.58)',
  },
  brakePedalActive: {
    backgroundColor: 'rgba(229, 83, 75, 0.38)',
    borderColor: '#FF6B61',
    transform: [{ scale: 0.95 }],
  },
  gasPedal: {
    backgroundColor: 'rgba(18, 24, 36, 0.78)',
    borderColor: 'rgba(63, 185, 80, 0.58)',
  },
  gasPedalActive: {
    backgroundColor: 'rgba(46, 160, 67, 0.40)',
    borderColor: '#56D364',
    transform: [{ scale: 0.95 }],
  },
  pedalGrooves: {
    width: 58,
    gap: 4,
  },
  pedalGrooveLine: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(230, 237, 243, 0.24)',
  },
  pedalLabel: {
    color: '#D5DCE6',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  pedalLabelActive: {
    color: '#FFFFFF',
  },
});
