import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AzLicensePlateBadge } from '../components/AzLicensePlateBadge';
import { UI_ASSETS } from '../data/assets';
import { getMapById } from '../data/maps';
import { getVehicleById } from '../data/vehicles';
import type { SavedProfile } from '../types/game';

interface MainMenuScreenProps {
  profile: SavedProfile;
  onPlay: () => void;
  onOpenGarage: () => void;
  onOpenMaps: () => void;
  onToggleSound: () => void;
}

/**
 * Fullscreen landscape Main Menu landing screen for "Yoxuş".
 * - Background: Baku twilight artwork (`bg_menu.jpg`)
 * - Top-left: Floating `logo_yoxus.png`
 * - Top-right: Dark-glass coin balance (`pickup_coin.png`) + Sound Mute/Unmute toggle
 * - Bottom-left: Active vehicle, map, record & custom Azerbaijani license plate badge
 * - Right side: Glossy thumb-friendly arcade buttons (`OYNA ▶`, `QARAJ`, `XƏRİTƏLƏR`)
 */
export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  profile,
  onPlay,
  onOpenGarage,
  onOpenMaps,
  onToggleSound,
}) => {
  const insets = useSafeAreaInsets();
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -6,
          duration: 1850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 4,
          duration: 1850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim]);

  const activeVehicle = getVehicleById(profile.selectedVehicleId);
  const activeMap = getMapById(profile.selectedMapId);
  const mapBest = profile.bestDistanceByMap[profile.selectedMapId] ?? 0;

  const padTop = Math.max(insets.top, 14);
  const padBottom = Math.max(insets.bottom, 16);
  const padSide = Math.max(insets.left, insets.right, 22);

  return (
    <ImageBackground
      source={UI_ASSETS.bgMenu}
      resizeMode="cover"
      style={styles.background}
    >
      {/* Subtle atmospheric dark tint so UI elements remain crisp over sunset art */}
      <View pointerEvents="none" style={styles.scrimTop} />
      <View pointerEvents="none" style={styles.scrimRight} />

      <View
        style={[
          styles.safeContainer,
          {
            paddingTop: padTop,
            paddingBottom: padBottom,
            paddingHorizontal: padSide,
          },
        ]}
      >
        {/* TOP ROW: Floating Logo (left) + Coin Balance & Sound Toggle (right) */}
        <View style={styles.topRow}>
          <Animated.View
            style={[
              styles.logoWrap,
              { transform: [{ translateY: floatAnim }] },
            ]}
          >
            <Image
              source={UI_ASSETS.logoYoxus}
              resizeMode="contain"
              style={styles.logoImage}
            />
          </Animated.View>

          <View style={styles.topRightCluster}>
            <View style={styles.coinGlassPill}>
              <Image
                source={UI_ASSETS.pickupCoin}
                resizeMode="contain"
                style={styles.coinIcon}
              />
              <Text style={styles.coinValueText}>{profile.totalCoins}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                profile.soundMuted ? 'Səsi aç' : 'Səsi bağla'
              }
              onPress={onToggleSound}
              style={({ pressed }) => [
                styles.soundGlassBtn,
                profile.soundMuted && styles.soundGlassBtnMuted,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.soundIconText}>
                {profile.soundMuted ? '🔇' : '🔊'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* BOTTOM / MAIN AREA: Active Setup Chip (bottom-left) + Arcade Buttons (right) */}
        <View style={styles.mainRow}>
          <View style={styles.setupGlassCard}>
            <View style={styles.setupTopLine}>
              <Text style={styles.setupVehicleName} numberOfLines={1}>
                {activeVehicle.name}
              </Text>
              <AzLicensePlateBadge plate={profile.selectedPlate} compact />
            </View>
            <View style={styles.setupBottomLine}>
              <Text style={styles.setupMapText} numberOfLines={1}>
                {activeMap.name}
              </Text>
              <Text style={styles.setupRecordText}>Rekord: {mapBest} m</Text>
            </View>
          </View>

          <View style={styles.buttonsStack}>
            {/* Primary Glowing Emerald-Green Play Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="OYNA"
              onPress={onPlay}
              style={({ pressed }) => [
                styles.playButton,
                pressed && styles.playButtonPressed,
              ]}
            >
              <View pointerEvents="none" style={styles.glossHighlight} />
              <Text style={styles.playButtonText}>OYNA ▶</Text>
            </Pressable>

            {/* Sleek Dark-Glass Garage Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="QARAJ"
              onPress={onOpenGarage}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}
            >
              <View pointerEvents="none" style={styles.secondaryGloss} />
              <Text style={styles.secondaryButtonText}>QARAJ</Text>
              <Text style={styles.secondaryHintText}>Maşın və Təkmilləşdir</Text>
            </Pressable>

            {/* Sleek Dark-Glass Maps Button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="XƏRİTƏLƏR"
              onPress={onOpenMaps}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}
            >
              <View pointerEvents="none" style={styles.secondaryGloss} />
              <Text style={styles.secondaryButtonText}>XƏRİTƏLƏR</Text>
              <Text style={styles.secondaryHintText}>4 Bakı Məkanı</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#0E1526',
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 110,
    backgroundColor: 'rgba(8, 12, 24, 0.32)',
  },
  scrimRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '44%',
    backgroundColor: 'rgba(8, 12, 24, 0.34)',
  },
  safeContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  logoWrap: {
    marginTop: 2,
  },
  logoImage: {
    width: 248,
    height: 94,
  },
  topRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  coinGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 18, 32, 0.78)',
    borderColor: 'rgba(247, 198, 72, 0.62)',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
    gap: 7,
  },
  coinIcon: {
    width: 22,
    height: 22,
  },
  coinValueText: {
    color: '#FFE07D',
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.4,
  },
  soundGlassBtn: {
    width: 42,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(12, 18, 32, 0.78)',
    borderColor: 'rgba(186, 206, 232, 0.36)',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundGlassBtnMuted: {
    backgroundColor: 'rgba(64, 18, 26, 0.84)',
    borderColor: 'rgba(240, 96, 92, 0.68)',
  },
  soundIconText: {
    fontSize: 17,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 16,
  },
  setupGlassCard: {
    backgroundColor: 'rgba(11, 17, 30, 0.76)',
    borderColor: 'rgba(176, 198, 224, 0.30)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
    maxWidth: 310,
  },
  setupTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  setupVehicleName: {
    color: '#F4F7FB',
    fontSize: 14,
    fontWeight: '900',
    flexShrink: 1,
  },
  setupBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  setupMapText: {
    color: '#9EC5FE',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  setupRecordText: {
    color: '#FFD86B',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  buttonsStack: {
    width: 244,
    gap: 10,
  },
  playButton: {
    height: 58,
    borderRadius: 16,
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 10,
  },
  playButtonPressed: {
    backgroundColor: '#15803D',
    transform: [{ scale: 0.96 }, { translateY: 2 }],
  },
  glossHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.6,
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  secondaryButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(13, 20, 35, 0.82)',
    borderColor: 'rgba(182, 204, 232, 0.36)',
    borderWidth: 1.5,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  secondaryGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  secondaryButtonText: {
    color: '#F4F7FB',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  secondaryHintText: {
    color: '#95A8C0',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
});
