import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { NavigationBar } from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { GameHud } from '../components/GameHud';
import { GAME_HTML } from '../game/gameHtml';
import type {
  GameOverReason,
  GameUiState,
  SavedProgress,
  VehicleControlInput,
  WebViewToRNMessage,
} from '../types/game';
import { loadSavedProgress, saveProgress } from '../utils/storage';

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
  fps: 60,
  showDebugFps: false,
};

/**
 * Fullscreen landscape-locked WebView host with 10 Hz throttled telemetry bridge,
 * AsyncStorage persistence, expo-haptics feedback, and multi-touch thumb pedals.
 */
export const GameScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<object>>(null);

  const controlsRef = useRef<VehicleControlInput>({
    throttle: 0,
    brake: 0,
  });

  // Track persisted progress and ensure each run's coins are committed exactly once
  const savedProgressRef = useRef<SavedProgress>({
    totalCoins: 0,
    bestDistance: 0,
  });
  const latestRunMetricsRef = useRef<{ distance: number; runCoins: number }>({
    distance: 0,
    runCoins: 0,
  });
  const runCommittedRef = useRef(false);
  const lastCoinHapticMsRef = useRef(0);

  const [brakeActive, setBrakeActive] = useState(false);
  const [throttleActive, setThrottleActive] = useState(false);
  const [uiState, setUiState] = useState<GameUiState>(INITIAL_UI_STATE);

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

    loadSavedProgress().then((saved) => {
      if (!mounted) return;
      savedProgressRef.current = saved;
      setUiState((prev) => ({
        ...prev,
        totalCoins: saved.totalCoins + (runCommittedRef.current ? 0 : prev.runCoins),
        bestDistance: Math.max(saved.bestDistance, prev.bestDistance),
      }));
    });

    return () => {
      mounted = false;
    };
  }, []);

  const commitRunProgress = useCallback(
    (finalDistance: number, finalRunCoins: number): {
      nextSaved: SavedProgress;
      isNewRecord: boolean;
    } => {
      if (runCommittedRef.current) {
        return {
          nextSaved: savedProgressRef.current,
          isNewRecord: false,
        };
      }
      runCommittedRef.current = true;

      const prevBest = savedProgressRef.current.bestDistance;
      const isNewRecord = finalDistance > prevBest && finalDistance > 0;
      const nextSaved: SavedProgress = {
        totalCoins: savedProgressRef.current.totalCoins + Math.max(0, finalRunCoins),
        bestDistance: Math.max(prevBest, finalDistance),
      };
      savedProgressRef.current = nextSaved;
      void saveProgress(nextSaved);

      return { nextSaved, isNewRecord };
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

  const handleRestart = useCallback(() => {
    // Persist any coins/record earned mid-run before resetting
    if (
      !runCommittedRef.current &&
      (latestRunMetricsRef.current.runCoins > 0 ||
        latestRunMetricsRef.current.distance > savedProgressRef.current.bestDistance)
    ) {
      commitRunProgress(
        latestRunMetricsRef.current.distance,
        latestRunMetricsRef.current.runCoins
      );
    }

    runCommittedRef.current = false;
    latestRunMetricsRef.current = { distance: 0, runCoins: 0 };
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);

    setUiState((prev) => ({
      ...prev,
      isGameOver: false,
      gameOverReason: null,
      isNewRecord: false,
      distance: 0,
      speed: 0,
      fuel: 100,
      runCoins: 0,
      totalCoins: savedProgressRef.current.totalCoins,
      bestDistance: savedProgressRef.current.bestDistance,
      isAirborne: false,
    }));

    webViewRef.current?.injectJavaScript(
      'window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.restart();true;'
    );
  }, [commitRunProgress]);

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
        setUiState((prev) => ({
          ...prev,
          isReady: true,
        }));
        return;
      }

      if (parsed.type === 'HUD_UPDATE') {
        const { distance, maxDistance, speed, fuel, runCoins, isAirborne, fps } =
          parsed.payload;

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
        } else {
          const now = Date.now();
          if (now - lastCoinHapticMsRef.current >= 90) {
            lastCoinHapticMsRef.current = now;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
              () => {}
            );
          }
        }

        setUiState((prev) =>
          prev.isGameOver
            ? prev
            : {
                ...prev,
                runCoins,
                fuel,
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

        const { nextSaved, isNewRecord } = commitRunProgress(
          bestRunDist,
          runCoins
        );
        triggerGameOverHaptic(reason);

        setUiState((prev) => ({
          ...prev,
          isGameOver: true,
          gameOverReason: reason,
          isNewRecord: prev.isGameOver ? prev.isNewRecord : isNewRecord,
          distance: prev.isGameOver ? prev.distance : distance,
          bestDistance: nextSaved.bestDistance,
          runCoins,
          totalCoins: nextSaved.totalCoins,
          speed: 0,
          fuel: reason === 'OUT_OF_FUEL' ? 0 : prev.fuel,
          isAirborne: false,
        }));
      }
    },
    [commitRunProgress, triggerGameOverHaptic]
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
        hideKeyboardAccessoryView
        onMessage={handleWebViewMessage}
      />

      {/* Thumb-Friendly Multi-Touch Pedals */}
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

      {/* Phase 2 HUD & Game Over Modal */}
      <GameHud
        uiState={uiState}
        topInset={insets.top}
        horizontalInset={horizontalInset}
        onRestart={handleRestart}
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
