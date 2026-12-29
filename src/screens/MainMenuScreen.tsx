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
import { BlackGoldIcon } from '../components/BlackGoldIcon';
import { VehicleCompositePreview } from '../components/VehicleCompositePreview';
import { UI_ASSETS } from '../data/assets';
import { getMapById } from '../data/maps';
import { getVehicleById } from '../data/vehicles';
import type { SavedProfile } from '../types/game';
import { getDailyLoginStatus } from '../utils/storage';

interface MainMenuScreenProps {
  profile: SavedProfile;
  onPlay: () => void;
  onQuickPlay: () => void;
  onOpenEvents: () => void;
  onOpenDailyTasks: () => void;
  onOpenDailyBonus: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
}

/**
 * Vibrant fullscreen landscape Main Menu for "Yoxuş: Qafqaz Rallisi".
 * Streamlined CTA stack: Hero "OYNA ▶" + secondary "REJİMLƏR" + 1-tap "Son seçimlə sür ▶".
 */
export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  profile,
  onPlay,
  onQuickPlay,
  onOpenEvents,
  onOpenDailyTasks,
  onOpenDailyBonus,
  onToggleSound,
  onOpenSettings,
}) => {
  const insets = useSafeAreaInsets();
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -5,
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

  const dailyLogin = getDailyLoginStatus(profile);
  const hasClaimableDaily =
    profile.dailyTasks.tasks.some((t) => t.progress >= t.target && !t.claimed) ||
    (profile.dailyTasks.tasks.every((t) => t.progress >= t.target) &&
      !profile.dailyTasks.chestClaimed);

  const padTop = Math.max(insets.top, 12);
  const padBottom = Math.max(insets.bottom, 16);
  const padSide = Math.max(insets.left, insets.right, 20);

  return (
    <ImageBackground
      source={UI_ASSETS.menuBg}
      fadeDuration={0}
      resizeMode="cover"
      style={styles.background}
    >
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
        {/* TOP ROW: Floating Logo (left) + Daily Bonus, Missions, Daily Tasks, Coin Pill, Sound & Settings (right) */}
        <View style={styles.topRow}>
          <Animated.View
            style={[
              styles.logoWrap,
              { transform: [{ translateY: floatAnim }] },
            ]}
          >
            <Image
              source={UI_ASSETS.logoYoxus}
              fadeDuration={0}
              resizeMode="contain"
              style={styles.logoImage}
            />
          </Animated.View>

          <View style={styles.topRightCluster}>
            {dailyLogin.canClaim ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Gündəlik Bonus"
                onPress={onOpenDailyBonus}
                style={({ pressed }) => [
                  styles.dailyBonusBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.dailyBonusText}>
                  🎁 Gündəlik Bonus +{dailyLogin.rewardCoins}
                </Text>
                <View style={styles.bonusDot} />
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Günlük Tapşırıqlar"
              onPress={onOpenDailyTasks}
              style={({ pressed }) => [
                styles.dailyGlassBtn,
                hasClaimableDaily && styles.dailyGlassBtnReady,
                pressed && styles.pressed,
              ]}
            >
              <Image
                source={UI_ASSETS.dailyChest}
                fadeDuration={0}
                resizeMode="contain"
                style={styles.dailyChestIcon}
              />
              <Text style={styles.dailyBtnText}>Tapşırıq</Text>
              {hasClaimableDaily ? <View style={styles.claimDot} /> : null}
            </Pressable>

            <View style={styles.coinGlassPill}>
              <Image
                source={UI_ASSETS.pickupCoin}
                fadeDuration={0}
                resizeMode="contain"
                style={styles.coinIcon}
              />
              <Text style={styles.coinValueText}>{profile.totalCoins}</Text>
            </View>

            <View
              accessibilityLabel="Qara Qızıl"
              style={[
                styles.coinGlassPill,
                {
                  backgroundColor: 'rgba(14, 17, 23, 0.88)',
                  borderColor: 'rgba(245, 158, 11, 0.65)',
                },
              ]}
            >
              <BlackGoldIcon size={17} />
              <Text style={[styles.coinValueText, { color: '#FEF08A' }]}>
                {profile.blackGold}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                profile.settings.soundEnabled ? 'Səsi bağla' : 'Səsi aç'
              }
              onPress={onToggleSound}
              style={({ pressed }) => [
                styles.iconGlassBtn,
                !profile.settings.soundEnabled && styles.iconGlassBtnMuted,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.iconText}>
                {profile.settings.soundEnabled ? '🔊' : '🔇'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ayarlar"
              onPress={onOpenSettings}
              style={({ pressed }) => [
                styles.iconGlassBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.iconText}>⚙</Text>
            </Pressable>
          </View>
        </View>

        {/* BOTTOM ROW: Interactive 1-Tap Quick-Launch Card (bottom-left) + Arcade Buttons (right) */}
        <View style={styles.mainRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Son seçimlə sür"
            onPress={onQuickPlay}
            style={({ pressed }) => [
              styles.setupGlassCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 78,
                  height: 46,
                  borderRadius: 10,
                  backgroundColor: 'rgba(15, 23, 42, 0.72)',
                  borderColor: 'rgba(242, 204, 96, 0.35)',
                  borderWidth: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                <VehicleCompositePreview
                  vehicleId={activeVehicle.id}
                  width={70}
                  showDriver={false}
                />
              </View>
              <View style={{ gap: 4 }}>
                <View style={styles.setupTopLine}>
                  <Text style={styles.setupVehicleName}>{activeVehicle.name}</Text>
                  <AzLicensePlateBadge plate={profile.selectedPlate} compact />
                </View>
                <View style={styles.setupBottomLine}>
                  <Text style={styles.setupMapText}>{activeMap.name}</Text>
                  <View style={styles.recordRow}>
                    <Image
                      source={UI_ASSETS.recordMedal}
                      fadeDuration={0}
                      resizeMode="contain"
                      style={styles.medalIcon}
                    />
                    <Text style={styles.setupRecordText}>{mapBest} m</Text>
                  </View>
                </View>
              </View>
            </View>
            <View style={styles.quickPlayPill}>
              <Text style={styles.quickPlayPillText}>Son seçimlə sür ▶</Text>
            </View>
          </Pressable>

          <View style={styles.buttonsStack}>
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

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="REJİMLƏR"
              onPress={onOpenEvents}
              style={({ pressed }) => [
                styles.eventsButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.eventsButtonText}>REJİMLƏR</Text>
              <Text style={styles.secondaryHintText}>
                🍉 Qarpız Yolu · 🎊 Toy Karvanı
              </Text>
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
    backgroundColor: '#49588E',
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
    marginTop: 0,
  },
  logoImage: {
    width: 236,
    height: 88,
  },
  topRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dailyBonusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(180, 83, 9, 0.92)',
    borderColor: '#FDE047',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    gap: 6,
  },
  dailyBonusText: {
    color: '#FFFBEB',
    fontSize: 11.5,
    fontWeight: '900',
  },
  bonusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FDE047',
  },
  dailyGlassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 18, 32, 0.72)',
    borderColor: 'rgba(206, 224, 246, 0.44)',
    borderWidth: 1.2,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 5,
  },
  dailyGlassBtnReady: {
    borderColor: '#4ADE80',
    backgroundColor: 'rgba(16, 48, 32, 0.82)',
  },
  dailyChestIcon: {
    width: 22,
    height: 22,
  },
  dailyBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '900',
  },
  claimDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  coinGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 18, 32, 0.72)',
    borderColor: 'rgba(247, 198, 72, 0.72)',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 6,
  },
  coinIcon: {
    width: 21,
    height: 21,
  },
  coinValueText: {
    color: '#FFE07D',
    fontSize: 15,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  iconGlassBtn: {
    width: 38,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(12, 18, 32, 0.72)',
    borderColor: 'rgba(206, 224, 246, 0.44)',
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlassBtnMuted: {
    backgroundColor: 'rgba(84, 20, 28, 0.80)',
    borderColor: 'rgba(248, 113, 113, 0.75)',
  },
  iconText: {
    color: '#F8FAFC',
    fontSize: 16,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  setupGlassCard: {
    backgroundColor: 'rgba(12, 18, 32, 0.78)',
    borderColor: 'rgba(134, 239, 172, 0.45)',
    borderWidth: 1.3,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 7,
  },
  setupTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  setupVehicleName: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  setupBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  setupMapText: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '800',
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  medalIcon: {
    width: 15,
    height: 15,
  },
  setupRecordText: {
    color: '#FFE07D',
    fontSize: 12.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  quickPlayPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(22, 163, 74, 0.28)',
    borderColor: 'rgba(134, 239, 172, 0.7)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  quickPlayPillText: {
    color: '#BBF7D0',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  buttonsStack: {
    width: 244,
    gap: 10,
  },
  playButton: {
    height: 60,
    borderRadius: 16,
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 2.2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 9,
  },
  playButtonPressed: {
    backgroundColor: '#15803D',
    transform: [{ scale: 0.95 }, { translateY: 2 }],
  },
  glossHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '44%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 1.6,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  eventsButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(13, 20, 35, 0.82)',
    borderColor: 'rgba(247, 198, 72, 0.62)',
    borderWidth: 1.4,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventsButtonText: {
    color: '#FEF08A',
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  secondaryHintText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.96 }],
  },
});
