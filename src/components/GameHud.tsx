import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { UI_ASSETS } from '../data/assets';
import { getRegionalCargoDef, getTourStageById } from '../data/tour';
import type { GameUiState } from '../types/game';
import { AzLicensePlateBadge } from './AzLicensePlateBadge';
import { BlackGoldIcon } from './BlackGoldIcon';

interface GameHudProps {
  uiState: GameUiState;
  isPaused: boolean;
  isFullscreen?: boolean;
  showPhotoButton?: boolean;
  coinCombo: number;
  topInset: number;
  horizontalInset: number;
  onSetPaused: (paused: boolean) => void;
  onCameraShutter: () => void;
  onToggleFullscreen?: () => void;
  onRevive: () => void;
  onBazaarSell: () => void;
  onBazaarContinue: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenStats: () => void;
  onReturnHome: () => void;
  onToggleSound: () => void;
  onToggleDebugFps: () => void;
}

/**
 * Frameless Premium Azerbaijani HUD overlay, Pause modal & Game Over modal.
 * - Top-left: Frameless vertically stacked Fuel bar, Coins (+combo), Qara Qızıl
 * - Top-center: Semi-transparent Live GPS Route Progress Bar (milestones, Personal Record, or active Mission)
 * - Top-right: Minimal frameless Pause icon (plus Web Fullscreen on Web, optional Photo if enabled in Settings)
 */
export const GameHud: React.FC<GameHudProps> = ({
  uiState,
  isPaused,
  isFullscreen = false,
  showPhotoButton = false,
  coinCombo,
  topInset,
  horizontalInset,
  onSetPaused,
  onCameraShutter,
  onToggleFullscreen,
  onRevive,
  onBazaarSell,
  onBazaarContinue,
  onRestart,
  onOpenGarage,
  onOpenSettings,
  onOpenStats,
  onReturnHome,
  onToggleSound,
}) => {
  const padTop = Math.max(topInset, 10);
  const padSide = Math.max(horizontalInset, 16);

  const isLowFuel = uiState.fuel < 25 && !uiState.isGameOver;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const gpsPulseAnim = useRef(new Animated.Value(1)).current;
  const comboScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (coinCombo <= 0) return;
    comboScale.setValue(1.26);
    Animated.spring(comboScale, {
      toValue: 1,
      friction: 5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  }, [coinCombo, comboScale]);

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
    clampedFuel < 25 ? '#FF4D4D' : clampedFuel < 55 ? '#F5A623' : '#4ADE80';

  const liveBestDistance = Math.max(uiState.bestDistance, uiState.distance);
  const isCrash = uiState.gameOverReason === 'CRASH';
  const showWindBadge =
    !uiState.isGameOver &&
    (uiState.windPhase === 'WARNING' || uiState.windPhase === 'GUST');

  // Compute Live GPS Route Progress Bar state + remaining meters to target
  let gpsProgress = 0;
  let gpsTargetLabel = '🏁 200m';
  let gpsRemainingMeters = 200;
  let gpsAccent = '#38BDF8';
  let gpsSubLabel =
    !uiState.isTestDrive && !uiState.activeMissionId
      ? `Rekord: ${liveBestDistance} m`
      : '';

  if (uiState.activeMissionId === 'mission_watermelon') {
    const targetDist = uiState.missionHud?.targetDistance ?? 500;
    const prevBazaar = Math.max(0, targetDist - 500);
    const mult = uiState.missionHud?.bazaarMultiplier ?? 1.0;
    gpsRemainingMeters = Math.max(0, targetDist - uiState.distance);
    gpsProgress = Math.max(
      0,
      Math.min(1, (uiState.distance - prevBazaar) / 500)
    );
    gpsTargetLabel = `Bazar: ${targetDist}m (${mult.toFixed(1)}×) · ${gpsRemainingMeters}m`;
    gpsAccent = '#4ADE80';
  } else if (uiState.activeMissionId === 'mission_wedding') {
    const delta = uiState.missionHud?.convoyDistance ?? 95;
    const absDelta = Math.abs(Math.round(delta));
    gpsRemainingMeters = absDelta;
    if (absDelta <= 28) {
      gpsProgress = 1;
      gpsTargetLabel = '🎊 KARVANDASAN!';
      gpsAccent = '#4ADE80';
    } else if (delta < -28) {
      gpsProgress = 1;
      gpsTargetLabel = `⬅️ Geridə: ${absDelta}m (Yavaşla!)`;
      gpsAccent = '#F87171';
    } else {
      gpsProgress = Math.max(0, Math.min(1, 1 - Math.max(0, delta) / 420));
      gpsTargetLabel = `Karvana: ${Math.round(delta)}m`;
      gpsAccent = delta <= 130 ? '#FDE047' : '#F59E0B';
    }
  } else if (uiState.activeTourStageId) {
    const stage = getTourStageById(uiState.activeTourStageId);
    const d = uiState.distance;
    if (stage) {
      const [s1, s2, s3] = stage.starTargets;
      if (d < s1) {
        gpsRemainingMeters = Math.max(0, s1 - d);
        gpsProgress = Math.max(0, Math.min(1, d / Math.max(1, s1)));
        gpsTargetLabel = `${gpsRemainingMeters}m → ★ ${s1}m`;
        gpsAccent = '#38BDF8';
      } else if (d < s2) {
        gpsRemainingMeters = Math.max(0, s2 - d);
        gpsProgress = Math.max(0, Math.min(1, (d - s1) / Math.max(1, s2 - s1)));
        gpsTargetLabel = `${gpsRemainingMeters}m → ★★ ${s2}m`;
        gpsAccent = '#FDE047';
      } else if (d < s3) {
        gpsRemainingMeters = Math.max(0, s3 - d);
        gpsProgress = Math.max(0, Math.min(1, (d - s2) / Math.max(1, s3 - s2)));
        gpsTargetLabel = `${gpsRemainingMeters}m → ★★★ ${s3}m`;
        gpsAccent = '#F59E0B';
      } else {
        gpsRemainingMeters = 0;
        gpsProgress = 1;
        gpsTargetLabel = '★★★ TUR TAMAMLANDI!';
        gpsAccent = '#4ADE80';
      }
    }
  } else {
    const d = uiState.distance;
    let prevM = 0;
    let nextM = 200;
    if (d < 200) {
      prevM = 0; nextM = 200;
    } else if (d < 400) {
      prevM = 200; nextM = 400;
    } else if (d < 600) {
      prevM = 400; nextM = 600;
    } else if (d < 800) {
      prevM = 600; nextM = 800;
    } else {
      const step = Math.floor((d - 800) / 400);
      prevM = 800 + step * 400;
      nextM = prevM + 400;
    }

    if (
      !uiState.isTestDrive &&
      uiState.bestDistance > 30 &&
      uiState.bestDistance > d &&
      uiState.bestDistance <= nextM
    ) {
      gpsRemainingMeters = Math.max(0, uiState.bestDistance - d);
      gpsProgress = Math.max(
        0,
        Math.min(1, (d - prevM) / Math.max(1, uiState.bestDistance - prevM))
      );
      gpsTargetLabel = `${gpsRemainingMeters}m → ★ REKORD`;
      gpsAccent = '#FDE047';
      gpsSubLabel = '';
    } else {
      gpsRemainingMeters = Math.max(0, nextM - d);
      gpsProgress = Math.max(
        0,
        Math.min(1, (d - prevM) / Math.max(1, nextM - prevM))
      );
      gpsTargetLabel = `${gpsRemainingMeters}m → 🏁 ${nextM}m`;
      gpsAccent = d > 0 && d >= uiState.bestDistance && !uiState.isTestDrive ? '#FDE047' : '#38BDF8';
    }
  }

  const isApproachingTarget =
    gpsRemainingMeters <= 100 && gpsRemainingMeters > 0 && !uiState.isGameOver;

  useEffect(() => {
    if (!isApproachingTarget) {
      gpsPulseAnim.stopAnimation();
      gpsPulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(gpsPulseAnim, {
          toValue: 1.38,
          duration: 420,
          useNativeDriver: true,
        }),
        Animated.timing(gpsPulseAnim, {
          toValue: 0.92,
          duration: 420,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isApproachingTarget, gpsPulseAnim]);

  const gpsPercent = Math.round(gpsProgress * 100);

  return (
    <View pointerEvents="box-none" style={styles.overlayRoot}>
      {/* Top 3-Zone Frameless HUD Bar */}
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
        {/* TOP-LEFT: Compact Vertically Stacked Fuel, Coins (+Combo), Qara Qızıl, Cargo over subtle frosted backdrop */}
        <View pointerEvents="box-none" style={styles.leftZoneCol}>
          <View
            pointerEvents="none"
            style={{
              backgroundColor: 'rgba(10, 15, 28, 0.56)',
              borderRadius: 12,
              paddingHorizontal: 10,
              paddingVertical: 7,
              gap: 5,
            }}
          >
          {/* Row 1: Sleek Glowing Fuel Bar */}
          <Animated.View
            style={[
              {
                width: 128,
                gap: 3,
              },
              isLowFuel && { opacity: pulseAnim },
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  color: isLowFuel ? '#FCA5A5' : '#F8FAFC',
                  fontSize: 11,
                  fontWeight: '900',
                  letterSpacing: 0.4,
                  textShadowColor: 'rgba(0,0,0,0.9)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
              >
                {isLowFuel ? '⛽ AZ BENZİN!' : '⛽ BENZİN'}
              </Text>
              <Text
                style={{
                  color: isLowFuel ? '#FCA5A5' : '#FFFFFF',
                  fontSize: 11,
                  fontWeight: '900',
                  textShadowColor: 'rgba(0,0,0,0.9)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
              >
                {clampedFuel}%
              </Text>
            </View>
            <View
              style={{
                height: 6,
                borderRadius: 99,
                backgroundColor: 'rgba(10, 15, 28, 0.65)',
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${clampedFuel}%`,
                  borderRadius: 99,
                  backgroundColor: fuelFillColor,
                }}
              />
            </View>
          </Animated.View>

          {/* Row 2: Coin Counter + Rolling Combo */}
          <View
            pointerEvents="none"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <Image
              source={UI_ASSETS.pickupCoin}
              fadeDuration={0}
              resizeMode="contain"
              style={{ width: 17, height: 17 }}
            />
            <Text
              style={{
                color: '#FDE047',
                fontSize: 15,
                fontWeight: '900',
                fontVariant: ['tabular-nums'],
                textShadowColor: 'rgba(0,0,0,0.92)',
                textShadowOffset: { width: 0, height: 1.5 },
                textShadowRadius: 4,
              }}
            >
              {uiState.runCoins}
            </Text>
            {coinCombo > 0 && !uiState.isGameOver ? (
              <Animated.View
                style={[
                  styles.coinComboPill,
                  { transform: [{ scale: comboScale }] },
                ]}
              >
                <Text style={styles.coinComboText}>+{coinCombo}</Text>
              </Animated.View>
            ) : null}
          </View>

          {/* Row 3: Qara Qızıl Counter */}
          <View
            pointerEvents="none"
            accessibilityLabel="Qara Qızıl"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <BlackGoldIcon size={16} />
            <Text
              style={{
                color: '#FEF08A',
                fontSize: 14,
                fontWeight: '900',
                fontVariant: ['tabular-nums'],
                textShadowColor: 'rgba(0,0,0,0.92)',
                textShadowOffset: { width: 0, height: 1.5 },
                textShadowRadius: 4,
              }}
            >
              {uiState.totalBlackGold + uiState.runBlackGold}
            </Text>
          </View>

          {/* Row 4 (Regional Cargo mode): Live Cargo Counter (Qarpız / Göyçay Narı / Novruz Xonçası) */}
          {uiState.activeMissionId === 'mission_watermelon' ? (() => {
            const cDef = getRegionalCargoDef(
              uiState.missionHud?.cargoType ?? uiState.activeCargoType
            );
            const isXoncaWarned =
              cDef.id === 'novruz_xonca' && Boolean(uiState.missionHud?.xoncaWarned);
            const left = uiState.missionHud?.melonsLeft ?? (cDef.id === 'novruz_xonca' ? 1 : 2);
            const max = uiState.missionHud?.melonsMax ?? (cDef.id === 'novruz_xonca' ? 1 : 8);
            return (
              <View
                pointerEvents="none"
                accessibilityLabel={cDef.name}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Text style={{ fontSize: 15 }}>
                  {isXoncaWarned ? '⚠️' : cDef.emoji}
                </Text>
                <Text
                  style={{
                    color:
                      left === 0 || isXoncaWarned
                        ? '#FCA5A5'
                        : left >= max
                          ? '#FDE047'
                          : cDef.accentColor,
                    fontSize: 14.5,
                    fontWeight: '900',
                    fontVariant: ['tabular-nums'],
                    textShadowColor: 'rgba(0,0,0,0.95)',
                    textShadowOffset: { width: 0, height: 1.5 },
                    textShadowRadius: 4,
                  }}
                >
                  {cDef.id === 'novruz_xonca'
                    ? isXoncaWarned
                      ? 'Xonça: Diqqət!'
                      : 'Xonça: Salamat'
                    : `${left} / ${max}`}
                </Text>
              </View>
            );
          })() : null}
          </View>

          {showWindBadge || (uiState.inMud && !uiState.isGameOver) || (uiState.inSnow && !uiState.isGameOver) ? (
            <View pointerEvents="none" style={styles.leftWeatherRow}>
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
                  <Text style={styles.mudBadgeText}>YAĞIŞ / PALÇIQ</Text>
                </View>
              ) : null}

              {uiState.inSnow && !uiState.isGameOver ? (
                <View style={styles.windBadge}>
                  <Text style={styles.windBadgeText}>QAR / BUZ!</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* TOP-CENTER: Live GPS Progress Strip + Şənlik Meter over subtle frosted backdrop */}
        <View pointerEvents="none" style={styles.centerZone}>
          <View
            style={{
              minWidth: 232,
              maxWidth: 312,
              backgroundColor: 'rgba(10, 15, 28, 0.56)',
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 6,
              gap: 4,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 18,
                  fontWeight: '900',
                  fontVariant: ['tabular-nums'],
                  textShadowColor: 'rgba(0,0,0,0.95)',
                  textShadowOffset: { width: 0, height: 1.5 },
                  textShadowRadius: 5,
                }}
              >
                {uiState.distance} m
              </Text>
              <Text
                style={{
                  color: gpsAccent,
                  fontSize: 11,
                  fontWeight: '900',
                  letterSpacing: 0.25,
                  textShadowColor: 'rgba(0,0,0,0.95)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
              >
                {gpsTargetLabel}
              </Text>
            </View>

            {/* Glowing GPS Route Track + Moving Vehicle Marker + Pulsing Target Marker */}
            <View
              style={{
                height: 6,
                borderRadius: 99,
                backgroundColor: 'rgba(10, 15, 28, 0.45)',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${gpsPercent}%`,
                  borderRadius: 99,
                  backgroundColor: gpsAccent,
                }}
              />
              {/* Pulsing Target Marker on right end (pulses within 100m!) */}
              <Animated.View
                style={{
                  position: 'absolute',
                  right: -4,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: gpsAccent,
                  borderWidth: 1.5,
                  borderColor: '#FFFFFF',
                  transform: [{ scale: isApproachingTarget ? gpsPulseAnim : 1 }],
                }}
              />
              {/* Tiny moving vehicle marker */}
              <View
                style={{
                  position: 'absolute',
                  left: `${gpsPercent}%`,
                  marginLeft: -5,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 2,
                  borderColor: gpsAccent,
                }}
              />
            </View>

            {gpsSubLabel ? (
              <Text
                style={{
                  color: 'rgba(241, 245, 249, 0.92)',
                  fontSize: 9.5,
                  fontWeight: '800',
                  textAlign: 'center',
                  textShadowColor: 'rgba(0,0,0,0.92)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
              >
                {gpsSubLabel}
              </Text>
            ) : null}
          </View>

          {/* Sleek Frosted "🎊 ŞƏNLİK" Festivity Meter (0% -> 100%) beneath GPS strip */}
          {uiState.activeMissionId === 'mission_wedding' && !uiState.isGameOver ? (
            <View
              pointerEvents="none"
              style={{
                width: 232,
                backgroundColor: 'rgba(10, 15, 28, 0.56)',
                borderRadius: 10,
                paddingHorizontal: 11,
                paddingVertical: 5,
                gap: 3,
                marginTop: 3,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    color: uiState.missionHud?.inConvoyZone
                      ? '#FEF08A'
                      : '#FDE68A',
                    fontSize: 10.5,
                    fontWeight: '900',
                    letterSpacing: 0.6,
                    textShadowColor: 'rgba(0,0,0,0.95)',
                    textShadowOffset: { width: 0, height: 1 },
                    textShadowRadius: 4,
                  }}
                >
                  🎊 ŞƏNLİK
                </Text>
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: 10.5,
                    fontWeight: '900',
                    fontVariant: ['tabular-nums'],
                    textShadowColor: 'rgba(0,0,0,0.95)',
                    textShadowOffset: { width: 0, height: 1 },
                    textShadowRadius: 4,
                  }}
                >
                  {Math.max(0, Math.min(100, Math.round(uiState.missionHud?.festivity ?? 0)))}%
                </Text>
              </View>
              <View
                style={{
                  height: 6,
                  borderRadius: 99,
                  backgroundColor: 'rgba(10, 15, 28, 0.5)',
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    height: '100%',
                    width: `${Math.max(
                      0,
                      Math.min(100, Math.round(uiState.missionHud?.festivity ?? 0))
                    )}%`,
                    borderRadius: 99,
                    backgroundColor:
                      (uiState.missionHud?.festivity ?? 0) >= 75
                        ? '#4ADE80'
                        : uiState.missionHud?.inConvoyZone
                          ? '#F59E0B'
                          : '#FB7185',
                  }}
                />
              </View>
            </View>
          ) : null}

          {(uiState.isTestDrive || uiState.turboRemaining > 0) &&
          !uiState.isGameOver ? (
            <View style={styles.statusBadgesRow}>
              {uiState.isTestDrive ? (
                <View
                  style={{
                    backgroundColor: 'rgba(14, 116, 144, 0.86)',
                    borderColor: '#67E8F9',
                    borderWidth: 1,
                    borderRadius: 7,
                    paddingHorizontal: 8,
                    paddingVertical: 2.5,
                  }}
                >
                  <Text
                    style={{
                      color: '#ECFEFF',
                      fontSize: 10,
                      fontWeight: '900',
                      letterSpacing: 0.7,
                    }}
                  >
                    TEST SÜRÜŞÜ
                  </Text>
                </View>
              ) : null}

              {uiState.turboRemaining > 0 ? (
                <View style={styles.turboBadge}>
                  <Text style={styles.turboBadgeText}>
                    ÇAY TURBO! {uiState.turboRemaining.toFixed(1)}s
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* TOP-RIGHT: Minimal & Frameless Pause (plus Web Fullscreen on Web — Camera moved cleanly to Settings/Pause) */}
        <View pointerEvents="box-none" style={styles.rightZone}>
          {Platform.OS === 'web' && onToggleFullscreen ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isFullscreen ? 'Tam ekrandan çıx' : 'Tam ekran'}
              onPress={onToggleFullscreen}
              style={({ pressed }) => [
                {
                  paddingHorizontal: 6,
                  paddingVertical: 4,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                pressed && styles.buttonPressed,
              ]}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 20,
                  fontWeight: '900',
                  textShadowColor: 'rgba(0,0,0,0.9)',
                  textShadowOffset: { width: 0, height: 1.5 },
                  textShadowRadius: 5,
                }}
              >
                {isFullscreen ? '⤢' : '⛶'}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fasilə"
            onPress={() => onSetPaused(true)}
            style={({ pressed }) => [
              {
                paddingHorizontal: 8,
                paddingVertical: 4,
                alignItems: 'center',
                justifyContent: 'center',
              },
              pressed && styles.buttonPressed,
            ]}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 22,
                fontWeight: '900',
                textShadowColor: 'rgba(0,0,0,0.92)',
                textShadowOffset: { width: 0, height: 1.5 },
                textShadowRadius: 5,
              }}
            >
              ⏸
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Every-500m "Sat, yoxsa davam et?" Bazaar Decision Modal */}
      {uiState.bazaarCheckpoint && !uiState.isGameOver ? (() => {
        const bp = uiState.bazaarCheckpoint;
        const cDef = getRegionalCargoDef(bp.cargoType ?? uiState.activeCargoType);
        return (
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.pauseCard,
              {
                borderColor: cDef.accentColor,
                maxWidth: 440,
                gap: 12,
              },
            ]}
          >
            <View style={styles.pauseHeaderRow}>
              <Text
                style={[
                  styles.pauseTitle,
                  { color: cDef.accentColor, fontSize: 18 },
                ]}
              >
                {cDef.emoji} KƏND BAZARI — {bp.checkpointDist}m
              </Text>
              <View
                style={{
                  backgroundColor: 'rgba(250, 204, 21, 0.2)',
                  borderColor: 'rgba(250, 204, 21, 0.72)',
                  borderWidth: 1,
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text
                  style={{
                    color: '#FEF08A',
                    fontSize: 12,
                    fontWeight: '900',
                  }}
                >
                  {bp.multiplier.toFixed(1)}× · {cDef.badgeText}
                </Text>
              </View>
            </View>

            <View
              style={{
                backgroundColor: 'rgba(10, 15, 28, 0.84)',
                borderColor: 'rgba(148, 163, 184, 0.25)',
                borderWidth: 1,
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 10,
                gap: 6,
              }}
            >
              <View style={styles.statRow}>
                <Text style={styles.statRowLabel}>Salamat {cDef.name}</Text>
                <Text
                  style={[
                    styles.statRowValue,
                    { color: cDef.accentColor, fontSize: 14 },
                  ]}
                >
                  {cDef.emoji}{' '}
                  {cDef.id === 'novruz_xonca'
                    ? 'Salamat VIP Xonça'
                    : `${bp.melonsIntact}/${bp.melonsMax}`}
                </Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statRowLabel}>Bazar ödənişi</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[styles.statRowGold, { fontSize: 15 }]}>
                    +{uiState.bazaarCheckpoint.payoutCoins} 🪙
                  </Text>
                  {uiState.bazaarCheckpoint.payoutBlackGold > 0 ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 3,
                        backgroundColor: 'rgba(14, 17, 23, 0.92)',
                        borderColor: 'rgba(245, 158, 11, 0.6)',
                        borderWidth: 1,
                        borderRadius: 6,
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                      }}
                    >
                      <BlackGoldIcon size={13} />
                      <Text
                        style={{
                          color: '#FEF08A',
                          fontSize: 12,
                          fontWeight: '900',
                        }}
                      >
                        +{uiState.bazaarCheckpoint.payoutBlackGold}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {!uiState.bazaarCheckpoint.fullRewardActive ? (
                <Text
                  style={{
                    color: '#FDE68A',
                    fontSize: 10,
                    fontWeight: '700',
                  }}
                >
                  ⏳ Gündəlik tam mükafat limiti dolub — 35% qəpik ödənişi aktivdir.
                </Text>
              ) : null}
            </View>

            <View style={{ gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="İndi Sat"
                onPress={onBazaarSell}
                style={({ pressed }) => [
                  styles.pauseResumeBtn,
                  {
                    backgroundColor: '#16A34A',
                    borderColor: '#86EFAC',
                    borderWidth: 1.5,
                    paddingVertical: 12,
                  },
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={[styles.pauseResumeText, { fontSize: 15 }]}>
                  💰 İNDİ SAT (+{uiState.bazaarCheckpoint.payoutCoins}
                  {uiState.bazaarCheckpoint.payoutBlackGold > 0
                    ? ` · +${uiState.bazaarCheckpoint.payoutBlackGold} 🛢️`
                    : ''}
                  )
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Davam Et"
                onPress={onBazaarContinue}
                style={({ pressed }) => [
                  {
                    backgroundColor: 'rgba(180, 83, 9, 0.92)',
                    borderColor: '#FDE047',
                    borderWidth: 1.5,
                    borderRadius: 11,
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    alignItems: 'center',
                    gap: 2,
                  },
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={{
                    color: '#FFFBEB',
                    fontSize: 14,
                    fontWeight: '900',
                  }}
                >
                  🔥 DAVAM ET (Növbəti Bazar:{' '}
                  {uiState.bazaarCheckpoint.nextCheckpointDist}m)
                </Text>
                <Text
                  style={{
                    color: '#FEF08A',
                    fontSize: 10.5,
                    fontWeight: '800',
                  }}
                >
                  +35% Benzin · daha yüksək bazar qiyməti!
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
        );
      })() : null}

      {/* Pause Modal (FASILƏ) holding Səs, Statistika, Ayarlar, Davam et, Yenidən, Təkmilləşdir, Ana Menyu */}
      {isPaused && !uiState.isGameOver && !uiState.bazaarCheckpoint ? (
        <View style={styles.modalBackdrop}>
          <View style={styles.pauseCard}>
            <View style={styles.pauseHeaderRow}>
              <Text style={styles.pauseTitle}>FASILƏ</Text>
              <AzLicensePlateBadge plate={uiState.selectedPlate} compact />
            </View>

            <View style={styles.pauseQuickRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={uiState.soundEnabled ? 'Səsi bağla' : 'Səsi aç'}
                onPress={onToggleSound}
                style={({ pressed }) => [
                  styles.pauseToggleBtn,
                  !uiState.soundEnabled && styles.iconButtonMuted,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.pauseToggleText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                  {uiState.soundEnabled ? '🔊 Səs' : '🔇 Səssiz'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Statistika"
                onPress={onOpenStats}
                style={({ pressed }) => [
                  styles.pauseToggleBtn,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.pauseToggleText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                  📊 Statistika
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ayarlar"
                onPress={onOpenSettings}
                style={({ pressed }) => [
                  styles.pauseToggleBtn,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.pauseToggleText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                  ⚙ Ayarlar
                </Text>
              </Pressable>
            </View>

            <View style={styles.pauseMainActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Davam et"
                onPress={() => onSetPaused(false)}
                style={({ pressed }) => [
                  styles.pauseResumeBtn,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.pauseResumeText} numberOfLines={1}>
                  ▶ Davam et
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Yenidən başla"
                onPress={onRestart}
                style={({ pressed }) => [
                  styles.pauseSecondaryBtn,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.pauseSecondaryText} numberOfLines={1}>
                  ↻ Yenidən
                </Text>
              </Pressable>
            </View>

            <View style={styles.pauseFooterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Təkmilləşdir"
                onPress={onOpenGarage}
                style={({ pressed }) => [
                  styles.modalGarageButton,
                  { flex: 1.2, paddingHorizontal: 10 },
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={styles.modalGarageButtonText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  ⚙ Təkmilləşdir
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ana Menyu"
                onPress={onReturnHome}
                style={({ pressed }) => [
                  styles.modalHomeButton,
                  { flex: 1, paddingHorizontal: 10 },
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={styles.modalHomeButtonText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  ⌂ Ana Menyu
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Game Over / Mission Result Modal with Rotated Polaroid Snapshot */}
      {uiState.isGameOver ? (
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              uiState.snapshotUri ? styles.modalCardWide : null,
              !isCrash && styles.modalCardOutOfFuel,
              uiState.gameOverReason === 'MISSION_COMPLETE' && {
                borderColor: '#4ADE80',
              },
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <Text
                style={[
                  styles.modalTitle,
                  !isCrash && styles.modalTitleOutOfFuel,
                  uiState.gameOverReason === 'MISSION_COMPLETE' && {
                    color: '#4ADE80',
                  },
                ]}
              >
                {uiState.gameOverReason === 'MISSION_COMPLETE'
                  ? uiState.missionTitle ?? 'MİSSİYA TAMAMLANDI!'
                  : uiState.gameOverReason === 'MISSION_FAILED'
                    ? uiState.missionTitle ?? 'MİSSİYA UĞURSUZ!'
                    : isCrash
                      ? 'QƏZA!'
                      : 'BENZİN BİTDİ!'}
              </Text>
              {uiState.isNewRecord ? (
                <View style={styles.newRecordBadge}>
                  <Text style={styles.newRecordText}>★ YENİ REKORD!</Text>
                </View>
              ) : null}
              <AzLicensePlateBadge plate={uiState.selectedPlate} compact />
            </View>

            {uiState.missionSubtitle ? (
              <Text
                style={{
                  color:
                    uiState.gameOverReason === 'MISSION_COMPLETE'
                      ? '#BBF7D0'
                      : '#FED7AA',
                  fontSize: 12,
                  fontWeight: '700',
                  marginTop: -4,
                }}
              >
                {uiState.missionSubtitle}
              </Text>
            ) : null}

            <View style={styles.modalBodyRow}>
              {uiState.snapshotUri ? (
                <View style={styles.polaroidFrame}>
                  <Image
                    source={{ uri: uiState.snapshotUri }}
                    fadeDuration={0}
                    resizeMode="cover"
                    style={styles.polaroidPhoto}
                  />
                  <Text style={styles.polaroidCaption}>
                    {uiState.activeMapName} · {uiState.distance}m
                  </Text>
                </View>
              ) : null}

              <View style={styles.statsGrid}>
                <View style={styles.statRow}>
                  <Text style={styles.statRowLabel}>Məsafə</Text>
                  <Text style={styles.statRowValue}>{uiState.distance} m</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statRowLabel}>Rekord</Text>
                  <Text style={styles.statRowValue}>
                    {uiState.bestDistance} m
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <Text
                  style={{
                    color: '#94A3B8',
                    fontSize: 9.5,
                    fontWeight: '900',
                    letterSpacing: 0.7,
                    textTransform: 'uppercase',
                  }}
                >
                  QƏPİK BÖLGÜSÜ
                </Text>
                <View style={styles.statRow}>
                  <Text style={styles.statRowLabel}>Yol qəpikləri</Text>
                  <Text style={styles.statRowValue}>
                    +{uiState.coinBreakdown?.road ?? uiState.runCoins}
                  </Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statRowLabel}>Mərhələ & Fəndlər</Text>
                  <Text style={styles.statRowValue}>
                    +{uiState.coinBreakdown?.stuntsAndMilestones ?? 0}
                  </Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statRowLabel}>Radar bonusu</Text>
                  <Text style={styles.statRowValue}>
                    +{uiState.coinBreakdown?.radar ?? 0}
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statRow}>
                  <Text style={styles.statRowLabel}>
                    {uiState.isTestDrive ? 'Təcrübə qəpiyi (50%)' : 'Cəmi'}
                  </Text>
                  <Text style={styles.statRowGold}>
                    +{uiState.isTestDrive ? Math.round(uiState.runCoins * 0.5) : uiState.runCoins}
                  </Text>
                </View>
                {uiState.runBlackGold > 0 ? (
                  <View style={styles.statRow}>
                    <Text style={styles.statRowLabel}>Qara Qızıl</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <BlackGoldIcon size={13} />
                      <Text style={styles.statRowGold}>+{uiState.runBlackGold}</Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>

            {uiState.canRevive && uiState.totalBlackGold >= 3 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Davam et 3 Qara Qızıl"
                onPress={onRevive}
                style={({ pressed }) => [
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: '#111622',
                    borderColor: '#F59E0B',
                    borderWidth: 2,
                    borderRadius: 11,
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                  },
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <BlackGoldIcon size={18} />
                <Text
                  style={{
                    color: '#FEF08A',
                    fontSize: 14,
                    fontWeight: '900',
                    letterSpacing: 0.4,
                  }}
                >
                  Davam et (3 Qara Qızıl)
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.modalActionsRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ana Menyu"
                onPress={onReturnHome}
                style={({ pressed }) => [
                  styles.modalHomeButton,
                  { flex: 1, paddingHorizontal: 8 },
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <Text
                  style={styles.modalHomeButtonText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  ⌂ Ana Menyu
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Təkmilləşdir"
                onPress={onOpenGarage}
                style={({ pressed }) => [
                  styles.modalGarageButton,
                  { flex: 1.25, paddingHorizontal: 10 },
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <Text
                  style={styles.modalGarageButtonText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  ⚙ Təkmilləşdir
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Yenidən"
                onPress={onRestart}
                style={({ pressed }) => [
                  styles.modalResetButton,
                  !isCrash && styles.modalResetButtonFuel,
                  { flex: 1.35, paddingVertical: 12, paddingHorizontal: 10 },
                  pressed && styles.modalResetButtonPressed,
                ]}
              >
                <Text
                  style={[styles.modalResetButtonText, { fontSize: 15 }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  ↻ Yenidən
                </Text>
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
  leftZoneCol: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
    flexShrink: 1,
  },
  leftZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  leftWeatherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    flexWrap: 'nowrap',
    alignItems: 'center',
    gap: 7,
  },
  coinComboPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.92)',
    borderColor: '#FEF08A',
    borderWidth: 1.5,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  coinComboText: {
    color: '#FFFBEB',
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  fpsLiveBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderColor: 'rgba(88, 166, 255, 0.55)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  fpsLiveText: {
    color: '#7DD3FC',
    fontSize: 10,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  hudRoundBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 23, 42, 0.80)',
    borderColor: 'rgba(160, 178, 201, 0.36)',
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudRoundBtnText: {
    fontSize: 16,
  },
  pauseBtn: {
    borderColor: 'rgba(242, 204, 96, 0.55)',
  },
  pauseBtnText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '900',
  },
  pauseCard: {
    width: 340,
    maxWidth: '90%',
    backgroundColor: 'rgba(13, 19, 32, 0.96)',
    borderColor: 'rgba(242, 204, 96, 0.50)',
    borderWidth: 1.6,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 12,
  },
  pauseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pauseTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  pauseQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pauseToggleBtn: {
    flex: 1,
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderColor: 'rgba(148, 163, 184, 0.32)',
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: 'center',
  },
  pauseToggleText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
  },
  pauseMainActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pauseResumeBtn: {
    flex: 1.35,
    backgroundColor: '#22C55E',
    borderColor: '#86EFAC',
    borderWidth: 1.2,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  pauseResumeText: {
    color: '#052E16',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  pauseSecondaryBtn: {
    flex: 1,
    backgroundColor: 'rgba(30, 41, 59, 0.92)',
    borderColor: 'rgba(148, 163, 184, 0.42)',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  pauseSecondaryText: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '800',
  },
  pauseFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderColor: 'rgba(242, 204, 96, 0.58)',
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
    paddingHorizontal: 18,
    paddingVertical: 13,
    alignItems: 'center',
    width: 410,
    maxWidth: '94%',
  },
  modalCardWide: {
    width: 530,
  },
  modalBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 14,
    marginBottom: 12,
  },
  polaroidFrame: {
    width: 176,
    backgroundColor: '#F8FAFC',
    borderRadius: 4,
    paddingTop: 6,
    paddingHorizontal: 6,
    paddingBottom: 16,
    alignItems: 'center',
    transform: [{ rotate: '-3.5deg' }],
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 8,
  },
  polaroidPhoto: {
    width: 164,
    height: 92,
    borderRadius: 2,
    backgroundColor: '#0F172A',
  },
  polaroidCaption: {
    color: '#1E293B',
    fontSize: 9.5,
    fontWeight: '900',
    marginTop: 5,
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
    paddingHorizontal: 10,
    paddingVertical: 2.5,
  },
  newRecordText: {
    color: '#FFD86B',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  statsGrid: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 6,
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
