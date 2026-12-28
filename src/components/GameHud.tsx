import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { UI_ASSETS } from '../data/assets';
import type { GameUiState } from '../types/game';
import { AzLicensePlateBadge } from './AzLicensePlateBadge';

interface GameHudProps {
  uiState: GameUiState;
  topInset: number;
  horizontalInset: number;
  onRestart: () => void;
  onOpenGarage: () => void;
  onReturnHome: () => void;
  onToggleSound: () => void;
  onToggleDebugFps: () => void;
}

/**
 * Azerbaijani HUD overlay & Game Over modal.
 * - Top-left: Fuel gauge (pulsing crimson < 25%) + Coin counter with pickup_coin sprite
 * - Top-center: Distance (m), Record, + live ÇAY TURBO / XƏZRİ / PALÇIQ badges
 * - Top-right: Speed (km/saat), Qaraj, Sound Mute/Unmute (🔊/🔇), FPS toggle, Restart
 * - Game Over modal: AZ license plate badge, cleanly aligned stats, Ana Menyu, Qaraj & Yenidən başla
 */
export const GameHud: React.FC<GameHudProps> = ({
  uiState,
  topInset,
  horizontalInset,
  onRestart,
  onOpenGarage,
  onReturnHome,
  onToggleSound,
  onToggleDebugFps,
}) => {
  const padTop = Math.max(topInset, 12);
  const padSide = Math.max(horizontalInset, 16);

  const isLowFuel = uiState.fuel < 25 && !uiState.isGameOver;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isLowFuel) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.38,
          duration: 340,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 340,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isLowFuel, pulseAnim]);

  const clampedFuel = Math.max(0, Math.min(100, uiState.fuel));
  const fuelFillColor =
    clampedFuel < 25 ? '#FF4D4D' : clampedFuel < 55 ? '#F5A623' : '#46D160';

  const liveBestDistance = Math.max(uiState.bestDistance, uiState.distance);
  const isCrash = uiState.gameOverReason === 'CRASH';
  const showWindBadge =
    !uiState.isGameOver &&
    (uiState.windPhase === 'WARNING' || uiState.windPhase === 'GUST');

  return (
    <View pointerEvents="box-none" style={styles.overlayRoot}>
      {/* Top 3-Zone HUD Bar */}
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
        {/* TOP-LEFT: Fuel Gauge + Coin Counter */}
        <View pointerEvents="box-none" style={styles.leftZone}>
          <Animated.View
            style={[
              styles.fuelCard,
              isLowFuel && styles.fuelCardLow,
              isLowFuel && { opacity: pulseAnim },
            ]}
          >
            <View style={styles.fuelHeaderRow}>
              <Text style={[styles.fuelLabel, isLowFuel && styles.fuelLabelLow]}>
                {isLowFuel ? 'AZ BENZİN!' : 'BENZİN'}
              </Text>
              <Text style={styles.fuelPercentText}>{clampedFuel}%</Text>
            </View>
            <View style={styles.fuelTrack}>
              <View
                style={[
                  styles.fuelFill,
                  {
                    width: `${clampedFuel}%`,
                    backgroundColor: fuelFillColor,
                  },
                ]}
              />
            </View>
          </Animated.View>

          <View style={styles.coinBadge}>
            <Image
              source={UI_ASSETS.pickupCoin}
              resizeMode="contain"
              style={styles.coinIconImage}
            />
            <Text style={styles.coinValueText}>{uiState.runCoins}</Text>
          </View>
        </View>

        {/* TOP-CENTER: Distance (m), Record + Live Status Badges */}
        <View pointerEvents="none" style={styles.centerZone}>
          <View style={styles.distanceCard}>
            <Text style={styles.distanceValueText}>{uiState.distance} m</Text>
            <Text
              style={[
                styles.recordSubText,
                uiState.distance > 0 &&
                  uiState.distance >= uiState.bestDistance &&
                  styles.recordSubTextHighlight,
              ]}
            >
              Rekord: {liveBestDistance} m
            </Text>
          </View>

          <View style={styles.statusBadgesRow}>
            {uiState.turboRemaining > 0 && !uiState.isGameOver ? (
              <View style={styles.turboBadge}>
                <Text style={styles.turboBadgeText}>
                  ÇAY TURBO! {uiState.turboRemaining.toFixed(1)}s
                </Text>
              </View>
            ) : null}

            {showWindBadge ? (
              <View
                style={[
                  styles.windBadge,
                  uiState.windPhase === 'GUST' && styles.windBadgeGust,
                ]}
              >
                <Text style={styles.windBadgeText}>
                  {uiState.windPhase === 'GUST'
                    ? '« XƏZRİ KÜLƏYİ!'
                    : '« XƏZRİ GƏLİR...'}
                </Text>
              </View>
            ) : null}

            {uiState.inMud && !uiState.isGameOver ? (
              <View style={styles.mudBadge}>
                <Text style={styles.mudBadgeText}>PALÇIQ!</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* TOP-RIGHT: Speed, Qaraj, Sound Mute, FPS Toggle, Restart */}
        <View pointerEvents="box-none" style={styles.rightZone}>
          <View style={styles.speedCard}>
            <Text style={styles.speedValueText}>{uiState.speed}</Text>
            <Text style={styles.speedUnitText}>km/saat</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Qaraj"
            onPress={onOpenGarage}
            style={({ pressed }) => [
              styles.garageButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.garageButtonText}>Qaraj</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={uiState.soundMuted ? 'Səsi aç' : 'Səsi bağla'}
            onPress={onToggleSound}
            style={({ pressed }) => [
              styles.iconButton,
              uiState.soundMuted && styles.iconButtonMuted,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.iconButtonText}>
              {uiState.soundMuted ? '🔇' : '🔊'}
            </Text>
          </Pressable>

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
              {uiState.showDebugFps ? `${uiState.fps}` : 'FPS'}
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
            <Text style={styles.restartButtonText}>↻</Text>
          </Pressable>
        </View>
      </View>

      {/* Game Over Modal (QƏZA! / BENZİN BİTDİ!) */}
      {uiState.isGameOver ? (
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              !isCrash && styles.modalCardOutOfFuel,
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <Text
                style={[
                  styles.modalTitle,
                  !isCrash && styles.modalTitleOutOfFuel,
                ]}
              >
                {isCrash ? 'QƏZA!' : 'BENZİN BİTDİ!'}
              </Text>
              <AzLicensePlateBadge plate={uiState.selectedPlate} compact />
            </View>

            {uiState.isNewRecord ? (
              <View style={styles.newRecordBadge}>
                <Text style={styles.newRecordText}>★ YENİ REKORD!</Text>
              </View>
            ) : null}

            <View style={styles.statsGrid}>
              <View style={styles.statRow}>
                <Text style={styles.statRowLabel}>Məsafə</Text>
                <Text style={styles.statRowValue}>{uiState.distance} m</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statRowLabel}>
                  Rekord ({uiState.activeMapName})
                </Text>
                <Text style={styles.statRowValue}>{uiState.bestDistance} m</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statRow}>
                <Text style={styles.statRowLabel}>Qazanılan qəpik</Text>
                <Text style={styles.statRowGold}>+{uiState.runCoins}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statRowLabel}>Ümumi qəpik</Text>
                <Text style={styles.statRowGold}>{uiState.totalCoins}</Text>
              </View>
            </View>

            <View style={styles.modalActionsRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ana Menyu"
                onPress={onReturnHome}
                style={({ pressed }) => [
                  styles.modalHomeButton,
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <Text style={styles.modalHomeButtonText}>⌂ Ana Menyu</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Qaraj"
                onPress={onOpenGarage}
                style={({ pressed }) => [
                  styles.modalGarageButton,
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <Text style={styles.modalGarageButtonText}>Qaraj</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Yenidən başla"
                onPress={onRestart}
                style={({ pressed }) => [
                  styles.modalResetButton,
                  !isCrash && styles.modalResetButtonFuel,
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <Text style={styles.modalResetButtonText}>Yenidən başla</Text>
              </Pressable>
            </View>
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
    gap: 8,
  },
  leftZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  fuelCard: {
    backgroundColor: 'rgba(15, 21, 33, 0.82)',
    borderColor: 'rgba(160, 178, 201, 0.30)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    width: 118,
  },
  fuelCardLow: {
    borderColor: '#FF5252',
    backgroundColor: 'rgba(58, 16, 22, 0.90)',
  },
  fuelHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  fuelLabel: {
    color: '#A9B6C7',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  fuelLabelLow: {
    color: '#FF7B72',
  },
  fuelPercentText: {
    color: '#E6EDF3',
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  fuelTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  fuelFill: {
    height: '100%',
    borderRadius: 4,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 21, 33, 0.82)',
    borderColor: 'rgba(247, 183, 49, 0.42)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 7,
    gap: 5,
  },
  coinIconImage: {
    width: 19,
    height: 19,
  },
  coinValueText: {
    color: '#FFD86B',
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  centerZone: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  distanceCard: {
    backgroundColor: 'rgba(15, 21, 33, 0.82)',
    borderColor: 'rgba(160, 178, 201, 0.28)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 5,
    alignItems: 'center',
    minWidth: 112,
  },
  distanceValueText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  recordSubText: {
    color: '#9BA9BB',
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  recordSubTextHighlight: {
    color: '#FFD86B',
  },
  statusBadgesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  turboBadge: {
    backgroundColor: 'rgba(230, 126, 34, 0.90)',
    borderColor: '#FFE082',
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  turboBadgeText: {
    color: '#FFFDF5',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
  },
  windBadge: {
    backgroundColor: 'rgba(20, 48, 78, 0.84)',
    borderColor: '#79C0FF',
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  windBadgeGust: {
    backgroundColor: 'rgba(21, 86, 138, 0.94)',
    borderColor: '#D2ECFF',
  },
  windBadgeText: {
    color: '#E6F4FF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  mudBadge: {
    backgroundColor: 'rgba(66, 39, 25, 0.92)',
    borderColor: '#D49A74',
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  mudBadgeText: {
    color: '#F5CBA7',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  rightZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  speedCard: {
    backgroundColor: 'rgba(15, 21, 33, 0.82)',
    borderColor: 'rgba(160, 178, 201, 0.28)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'flex-end',
    minWidth: 62,
  },
  speedValueText: {
    color: '#E6EDF3',
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  speedUnitText: {
    color: '#8B98A9',
    fontSize: 9,
    fontWeight: '700',
  },
  garageButton: {
    backgroundColor: 'rgba(242, 204, 96, 0.18)',
    borderColor: 'rgba(242, 204, 96, 0.62)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  garageButtonText: {
    color: '#F2CC60',
    fontSize: 12,
    fontWeight: '900',
  },
  iconButton: {
    backgroundColor: 'rgba(15, 21, 33, 0.78)',
    borderColor: 'rgba(154, 164, 178, 0.30)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 6,
  },
  iconButtonMuted: {
    borderColor: 'rgba(229, 83, 75, 0.55)',
    backgroundColor: 'rgba(54, 18, 22, 0.78)',
  },
  iconButtonText: {
    fontSize: 14,
  },
  fpsButton: {
    backgroundColor: 'rgba(15, 21, 33, 0.72)',
    borderColor: 'rgba(154, 164, 178, 0.25)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 8,
  },
  fpsButtonActive: {
    borderColor: 'rgba(88, 166, 255, 0.65)',
    backgroundColor: 'rgba(20, 32, 48, 0.85)',
  },
  fpsButtonText: {
    color: '#8B95A3',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  fpsButtonTextActive: {
    color: '#79C0FF',
  },
  restartButton: {
    backgroundColor: 'rgba(26, 33, 46, 0.88)',
    borderColor: 'rgba(185, 194, 206, 0.38)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  restartButtonText: {
    color: '#E6EDF3',
    fontSize: 14,
    fontWeight: '800',
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 12, 20, 0.66)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: 'rgba(18, 23, 34, 0.97)',
    borderColor: 'rgba(229, 83, 75, 0.72)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 15,
    alignItems: 'center',
    width: 410,
    maxWidth: '94%',
  },
  modalCardOutOfFuel: {
    borderColor: 'rgba(245, 166, 35, 0.78)',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 8,
  },
  modalTitle: {
    color: '#FF6B61',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  modalTitleOutOfFuel: {
    color: '#FFB74D',
  },
  newRecordBadge: {
    backgroundColor: 'rgba(247, 183, 49, 0.20)',
    borderColor: '#F7B731',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginBottom: 9,
  },
  newRecordText: {
    color: '#FFD86B',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  statsGrid: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 7,
    marginBottom: 14,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    gap: 16,
  },
  statRowLabel: {
    color: '#9BA9BB',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  statRowValue: {
    color: '#E6EDF3',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  statRowGold: {
    color: '#FFD86B',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  statDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: 2,
  },
  modalActionsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  modalHomeButton: {
    flex: 0.32,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(182, 204, 232, 0.36)',
    borderWidth: 1.2,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHomeButtonText: {
    color: '#E6EDF3',
    fontSize: 12,
    fontWeight: '800',
  },
  modalGarageButton: {
    flex: 0.28,
    backgroundColor: 'rgba(242, 204, 96, 0.16)',
    borderColor: '#F2CC60',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalGarageButtonText: {
    color: '#F2CC60',
    fontSize: 13,
    fontWeight: '900',
  },
  modalResetButton: {
    flex: 0.4,
    backgroundColor: '#E5534B',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalResetButtonFuel: {
    backgroundColor: '#E08A1E',
  },
  modalResetButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  modalResetButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
