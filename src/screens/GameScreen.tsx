import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { GameHud } from '../components/GameHud';
import { UI_ASSETS } from '../data/assets';
import { getMapById } from '../data/maps';
import {
  computeUpgradedVehicleStats,
  getVehicleById,
} from '../data/vehicles';
import { GAME_HTML } from '../game/gameHtml';
import type {
  GameOverReason,
  GameUiState,
  RunSimulationConfig,
  SavedProfile,
  VehicleControlInput,
  WebViewToRNMessage,
} from '../types/game';

interface GameScreenProps {
  profile: SavedProfile;
  onCommitRun: (
    finalDistance: number,
    finalRunCoins: number
  ) => { nextProfile: SavedProfile; isNewRecord: boolean };
  onOpenGarage: () => void;
  onReturnHome: () => void;
  onToggleSound: () => void;
}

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

function createInitialUiState(profile: SavedProfile): GameUiState {
  return {
    isReady: false,
    isGameOver: false,
    gameOverReason: null,
    isNewRecord: false,
    distance: 0,
    bestDistance: profile.bestDistanceByMap[profile.selectedMapId] ?? 0,
    speed: 0,
    fuel: 100,
    runCoins: 0,
    totalCoins: profile.totalCoins,
    isAirborne: false,
    turboRemaining: 0,
    windPhase: 'CALM',
    windStrength: 0,
    inMud: false,
    soundMuted: profile.soundMuted,
    selectedPlate: profile.selectedPlate,
    activeVehicleName: getVehicleById(profile.selectedVehicleId).name,
    activeMapName: getMapById(profile.selectedMapId).name,
    fps: 60,
    showDebugFps: false,
  };
}

/**
 * Fullscreen landscape WebView gameplay host with real metal brake/gas pedals,
 * instant multi-touch bridge, offline Web Audio SFX sync, haptics, and HUD.
 */
export const GameScreen: React.FC<GameScreenProps> = ({
  profile,
  onCommitRun,
  onOpenGarage,
  onReturnHome,
  onToggleSound,
}) => {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<object>>(null);

  const controlsRef = useRef<VehicleControlInput>({
    throttle: 0,
    brake: 0,
  });

  const profileRef = useRef<SavedProfile>(profile);
  const webViewReadyRef = useRef(false);
  const latestRunMetricsRef = useRef<{ distance: number; runCoins: number }>({
    distance: 0,
    runCoins: 0,
  });
  const runCommittedRef = useRef(false);
  const lastCoinHapticMsRef = useRef(0);

  const [brakeActive, setBrakeActive] = useState(false);
  const [throttleActive, setThrottleActive] = useState(false);
  const [uiState, setUiState] = useState<GameUiState>(() =>
    createInitialUiState(profile)
  );

  // Keep profileRef synced and push live sound mute toggles to WebView immediately
  useEffect(() => {
    const prevMuted = profileRef.current.soundMuted;
    profileRef.current = profile;

    setUiState((prev) => ({
      ...prev,
      totalCoins: profile.totalCoins,
      soundMuted: profile.soundMuted,
      selectedPlate: profile.selectedPlate,
      activeVehicleName: getVehicleById(profile.selectedVehicleId).name,
      activeMapName: getMapById(profile.selectedMapId).name,
    }));

    if (webViewReadyRef.current && prevMuted !== profile.soundMuted) {
      webViewRef.current?.injectJavaScript(
        `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.setMuted(${profile.soundMuted ? 'true' : 'false'});true;`
      );
    }
  }, [profile]);

  const injectConfigAndRestart = useCallback((nextProfile: SavedProfile) => {
    const config = buildRunConfig(nextProfile);
    const payloadJson = JSON.stringify(config);
    webViewRef.current?.injectJavaScript(
      `window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.configureAndRestart(${payloadJson});true;`
    );
  }, []);

  const bankCurrentRunIfNeeded = useCallback((): {
    nextProfile: SavedProfile;
    isNewRecord: boolean;
  } => {
    if (runCommittedRef.current) {
      return {
        nextProfile: profileRef.current,
        isNewRecord: false,
      };
    }

    const cur = profileRef.current;
    const prevBest = cur.bestDistanceByMap[cur.selectedMapId] ?? 0;
    const { distance, runCoins } = latestRunMetricsRef.current;

    if (runCoins > 0 || distance > prevBest) {
      runCommittedRef.current = true;
      const result = onCommitRun(distance, runCoins);
      profileRef.current = result.nextProfile;
      return result;
    }

    return {
      nextProfile: cur,
      isNewRecord: false,
    };
  }, [onCommitRun]);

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

      const mapBest =
        targetProfile.bestDistanceByMap[targetProfile.selectedMapId] ?? 0;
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
    const { nextProfile } = bankCurrentRunIfNeeded();
    startFreshRun(nextProfile);
  }, [bankCurrentRunIfNeeded, startFreshRun]);

  const handleOpenGaragePress = useCallback(() => {
    bankCurrentRunIfNeeded();
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    onOpenGarage();
  }, [bankCurrentRunIfNeeded, onOpenGarage]);

  const handleReturnHomePress = useCallback(() => {
    bankCurrentRunIfNeeded();
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    onReturnHome();
  }, [bankCurrentRunIfNeeded, onReturnHome]);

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

        let nextProfile = profileRef.current;
        let isNewRecord = false;
        if (!runCommittedRef.current) {
          runCommittedRef.current = true;
          const committed = onCommitRun(bestRunDist, runCoins);
          nextProfile = committed.nextProfile;
          isNewRecord = committed.isNewRecord;
          profileRef.current = nextProfile;
        }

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
    [injectConfigAndRestart, onCommitRun, triggerGameOverHaptic]
  );

  const horizontalInset = Math.max(insets.left, insets.right, 18);
  const bottomInset = Math.max(insets.bottom, 12);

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

      {/* Real Studio Metal Pedals (Instant Multi-Touch Responder Controls) */}
      {!uiState.isGameOver ? (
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
          {/* Bottom-Left Metal Brake Pedal: ƏYLƏC */}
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
              styles.pedalHitArea,
              styles.brakeHitArea,
              brakeActive && styles.pedalPressed,
            ]}
          >
            {brakeActive ? (
              <View pointerEvents="none" style={styles.brakeGlow} />
            ) : null}
            <Image
              source={UI_ASSETS.pedalBrake}
              resizeMode="contain"
              style={styles.brakePedalImage}
            />
            <Text
              style={[
                styles.pedalCaption,
                brakeActive && styles.brakeCaptionActive,
              ]}
            >
              ƏYLƏC
            </Text>
          </View>

          {/* Bottom-Right Metal Gas Pedal: QAZ */}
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
              styles.pedalHitArea,
              styles.gasHitArea,
              throttleActive && styles.pedalPressed,
            ]}
          >
            {throttleActive ? (
              <View pointerEvents="none" style={styles.gasGlow} />
            ) : null}
            <Image
              source={UI_ASSETS.pedalGas}
              resizeMode="contain"
              style={styles.gasPedalImage}
            />
            <Text
              style={[
                styles.pedalCaption,
                throttleActive && styles.gasCaptionActive,
              ]}
            >
              QAZ
            </Text>
          </View>
        </View>
      ) : null}

      {/* Top HUD & Game Over Modal */}
      <GameHud
        uiState={uiState}
        topInset={insets.top}
        horizontalInset={horizontalInset}
        onRestart={handleRestart}
        onOpenGarage={handleOpenGaragePress}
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
  pedalHitArea: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 2,
  },
  brakeHitArea: {
    minWidth: 138,
    minHeight: 112,
  },
  gasHitArea: {
    minWidth: 116,
    minHeight: 134,
  },
  pedalPressed: {
    transform: [{ scale: 0.92 }, { translateY: 6 }],
  },
  brakeGlow: {
    position: 'absolute',
    bottom: 14,
    width: 124,
    height: 86,
    borderRadius: 24,
    backgroundColor: 'rgba(239, 68, 68, 0.34)',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 18,
  },
  gasGlow: {
    position: 'absolute',
    bottom: 14,
    width: 96,
    height: 116,
    borderRadius: 24,
    backgroundColor: 'rgba(34, 197, 94, 0.34)',
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 18,
  },
  brakePedalImage: {
    width: 124,
    height: 94,
  },
  gasPedalImage: {
    width: 94,
    height: 124,
  },
  pedalCaption: {
    marginTop: -4,
    color: 'rgba(241, 245, 249, 0.85)',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  brakeCaptionActive: {
    color: '#FCA5A5',
  },
  gasCaptionActive: {
    color: '#86EFAC',
  },
});
