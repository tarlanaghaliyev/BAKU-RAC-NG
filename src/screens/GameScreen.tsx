import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { NavigationBar } from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { GameHud } from '../components/GameHud';
import { GAME_HTML } from '../game/gameHtml';
import type {
  GameUiState,
  VehicleControlInput,
  WebViewToRNMessage,
} from '../types/game';

const INITIAL_UI_STATE: GameUiState = {
  isReady: false,
  isCrashed: false,
  distance: 0,
  maxDistance: 0,
  speed: 0,
  isAirborne: false,
  fps: 60,
  showDebugFps: true,
};

/**
 * Fullscreen landscape-locked WebView host with 10 Hz throttled telemetry bridge
 * and zero-latency multi-touch thumb pedals (ƏYLƏC bottom-left, QAZ bottom-right).
 */
export const GameScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<object>>(null);

  // Mutable control state pushed immediately via injectJavaScript before React re-renders
  const controlsRef = useRef<VehicleControlInput>({
    throttle: 0,
    brake: 0,
  });

  const [brakeActive, setBrakeActive] = useState(false);
  const [throttleActive, setThrottleActive] = useState(false);
  const [uiState, setUiState] = useState<GameUiState>(INITIAL_UI_STATE);

  useEffect(() => {
    let mounted = true;
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => {
        // Gracefully tolerate platforms/devices that restrict runtime orientation locking
        if (!mounted) return;
      }
    );
    if (Platform.OS === 'android') {
      try {
        NavigationBar.setHidden(true);
      } catch {
        // Ignore on unsupported environments (e.g., older OS / web)
      }
    }
    return () => {
      mounted = false;
    };
  }, []);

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
    controlsRef.current = { throttle: 0, brake: 0 };
    setBrakeActive(false);
    setThrottleActive(false);
    setUiState((prev) => ({
      ...prev,
      isCrashed: false,
      distance: 0,
      speed: 0,
      isAirborne: false,
    }));
    webViewRef.current?.injectJavaScript(
      'window.__YOXUS_BRIDGE__&&window.__YOXUS_BRIDGE__.restart();true;'
    );
  }, []);

  const handleToggleDebugFps = useCallback(() => {
    setUiState((prev) => ({
      ...prev,
      showDebugFps: !prev.showDebugFps,
    }));
  }, []);

  const handleWebViewMessage = useCallback((event: WebViewMessageEvent) => {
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
      const { distance, maxDistance, speed, isAirborne, fps } = parsed.payload;
      setUiState((prev) => {
        if (prev.isCrashed) {
          return {
            ...prev,
            fps,
          };
        }
        return {
          ...prev,
          distance,
          maxDistance: Math.max(prev.maxDistance, maxDistance),
          speed,
          isAirborne,
          fps,
        };
      });
      return;
    }

    if (parsed.type === 'CRASH') {
      const { distance, maxDistance } = parsed.payload;
      setUiState((prev) => ({
        ...prev,
        isCrashed: true,
        distance: prev.isCrashed ? prev.distance : distance,
        maxDistance: Math.max(prev.maxDistance, maxDistance),
        speed: 0,
        isAirborne: false,
      }));
    }
  }, []);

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

      {/* Thumb-Friendly Multi-Touch Pedals (placed beneath crash modal so modal captures reset taps) */}
      {!uiState.isCrashed ? (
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

      {/* Minimal HUD & Crash Overlay */}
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
    backgroundColor: '#1B1F24',
  },
  webview: {
    flex: 1,
    backgroundColor: '#1B1F24',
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
    backgroundColor: 'rgba(26, 30, 38, 0.76)',
    borderColor: 'rgba(229, 83, 75, 0.55)',
  },
  brakePedalActive: {
    backgroundColor: 'rgba(229, 83, 75, 0.36)',
    borderColor: '#FF6B61',
    transform: [{ scale: 0.95 }],
  },
  gasPedal: {
    backgroundColor: 'rgba(26, 30, 38, 0.76)',
    borderColor: 'rgba(63, 185, 80, 0.55)',
  },
  gasPedalActive: {
    backgroundColor: 'rgba(46, 160, 67, 0.38)',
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
