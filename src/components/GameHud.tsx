import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GameUiState } from '../types/game';

interface GameHudProps {
  uiState: GameUiState;
  topInset: number;
  horizontalInset: number;
  onRestart: () => void;
  onToggleDebugFps: () => void;
}

/**
 * Minimal Azerbaijani greybox HUD overlay + zero-latency crash modal.
 * Uses pointerEvents="box-none" so canvas & pedals remain unobstructed.
 */
export const GameHud: React.FC<GameHudProps> = ({
  uiState,
  topInset,
  horizontalInset,
  onRestart,
  onToggleDebugFps,
}) => {
  const padTop = Math.max(topInset, 12);
  const padSide = Math.max(horizontalInset, 16);

  return (
    <View pointerEvents="box-none" style={styles.overlayRoot}>
      {/* Top Telemetry Bar */}
      <View
        pointerEvents="box-none"
        style={[
          styles.topBar,
          {
            paddingTop: padTop,
            paddingHorizontal: padSide,
          },
        ]}
      >
        {/* Brand + Telemetry Readouts */}
        <View pointerEvents="box-none" style={styles.leftCluster}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandTitle}>YOXUŞ</Text>
            <Text style={styles.brandSub}>07 PROTOTİP</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Məsafə</Text>
            <Text style={styles.statValue}>{uiState.distance} m</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Sürət</Text>
            <Text style={styles.statValue}>{uiState.speed} km/saat</Text>
          </View>

          {uiState.isAirborne && !uiState.isCrashed ? (
            <View style={styles.airborneBadge}>
              <Text style={styles.airborneText}>HAVADA</Text>
            </View>
          ) : null}
        </View>

        {/* Right Controls: Debug FPS Toggle & Restart */}
        <View pointerEvents="box-none" style={styles.rightCluster}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="FPS göstəricisi"
            onPress={onToggleDebugFps}
            style={({ pressed }) => [
              styles.fpsButton,
              uiState.showDebugFps && styles.fpsButtonActive,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text
              style={[
                styles.fpsButtonText,
                uiState.showDebugFps && styles.fpsButtonTextActive,
              ]}
            >
              {uiState.showDebugFps ? `${uiState.fps} FPS` : 'FPS'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Yenidən"
            onPress={onRestart}
            style={({ pressed }) => [
              styles.restartButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.restartButtonText}>↻ Yenidən</Text>
          </Pressable>
        </View>
      </View>

      {/* Crash / Flip Reset Overlay */}
      {uiState.isCrashed ? (
        <View style={styles.crashBackdrop}>
          <View style={styles.crashCard}>
            <Text style={styles.crashBadge}>QƏZA</Text>
            <Text style={styles.crashMetrics}>
              Məsafə: {uiState.distance} m · Ən yaxşı: {uiState.maxDistance} m
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="QƏZA — Yenidən başla"
              onPress={onRestart}
              style={({ pressed }) => [
                styles.crashResetButton,
                pressed && styles.crashResetButtonPressed,
              ]}
            >
              <Text style={styles.crashResetButtonText}>
                QƏZA — Yenidən başla
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flexShrink: 1,
  },
  brandBadge: {
    backgroundColor: 'rgba(20, 24, 30, 0.84)',
    borderColor: 'rgba(154, 164, 178, 0.35)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  brandTitle: {
    color: '#F2CC60',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  brandSub: {
    color: '#8B95A3',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  statCard: {
    backgroundColor: 'rgba(20, 24, 30, 0.82)',
    borderColor: 'rgba(154, 164, 178, 0.28)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    minWidth: 92,
  },
  statLabel: {
    color: '#8B95A3',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  statValue: {
    color: '#E6EDF3',
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  airborneBadge: {
    backgroundColor: 'rgba(210, 153, 34, 0.22)',
    borderColor: '#D29922',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  airborneText: {
    color: '#F2CC60',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fpsButton: {
    backgroundColor: 'rgba(20, 24, 30, 0.78)',
    borderColor: 'rgba(154, 164, 178, 0.28)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  fpsButtonActive: {
    borderColor: '#58A6FF',
    backgroundColor: 'rgba(24, 36, 52, 0.88)',
  },
  fpsButtonText: {
    color: '#8B95A3',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  fpsButtonTextActive: {
    color: '#79C0FF',
  },
  restartButton: {
    backgroundColor: 'rgba(32, 38, 48, 0.88)',
    borderColor: 'rgba(185, 194, 206, 0.42)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  restartButtonText: {
    color: '#E6EDF3',
    fontSize: 13,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  crashBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 15, 19, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  crashCard: {
    backgroundColor: 'rgba(24, 28, 35, 0.96)',
    borderColor: 'rgba(229, 83, 75, 0.65)',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 26,
    paddingVertical: 20,
    alignItems: 'center',
    minWidth: 270,
  },
  crashBadge: {
    color: '#FF6B61',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.8,
    marginBottom: 6,
  },
  crashMetrics: {
    color: '#C9D1D9',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 16,
    fontVariant: ['tabular-nums'],
  },
  crashResetButton: {
    backgroundColor: '#E5534B',
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  crashResetButtonPressed: {
    backgroundColor: '#C9413A',
    transform: [{ scale: 0.97 }],
  },
  crashResetButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
