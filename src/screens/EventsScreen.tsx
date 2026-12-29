import React, { useState } from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlackGoldIcon } from '../components/BlackGoldIcon';
import { VehicleCompositePreview } from '../components/VehicleCompositePreview';
import { UI_ASSETS } from '../data/assets';
import { getVehicleById } from '../data/vehicles';
import type { MissionId, SavedProfile } from '../types/game';
import { getDailyMissionRewardStatus } from '../utils/storage';

export interface EventCardDefinition {
  id: MissionId;
  emoji: string;
  tag: string;
  title: string;
  shortDesc: string;
  details: string[];
  coinRewardLabel: string;
  blackGoldRewardLabel: string;
  accentColor: string;
  borderColor: string;
  badgeBg: string;
}

/**
 * Expandable catalog of Azerbaijani special events ("Etkinliklər").
 * New seasonal/regional events can be added simply by appending here.
 */
export const EVENTS_CATALOG: EventCardDefinition[] = [
  {
    id: 'mission_watermelon',
    emoji: '🍉',
    tag: 'YÜK DAŞIMA',
    title: 'Qarpız Daşıma',
    shortDesc: '3 qarpızı salmadan 500m-dəki bazara çatdır!',
    details: [
      'Damdakı yeşikdə 3 təzə qarpız daşıyırsan — sərt eniş və dik əyilmələrdə düşə bilər.',
      '500m BAZAR FİNİŞ qapısına nə qədər çox qarpız çatdırsan, mükafat bir o qədər yüksəkdir.',
      '1/3: +250 Qəpik (+1 🛢️) · 2/3: +500 Qəpik (+2 🛢️) · 3/3: +900 Qəpik (+4 🛢️)',
    ],
    coinRewardLabel: '+900 Qəpik-ə qədər',
    blackGoldRewardLabel: '+4 Qara Qızıl',
    accentColor: '#22C55E',
    borderColor: 'rgba(34, 197, 94, 0.58)',
    badgeBg: 'rgba(20, 83, 45, 0.72)',
  },
  {
    id: 'mission_wedding',
    emoji: '🎊',
    tag: 'ZAMANA QARŞI',
    title: 'Toy Karvanına Çat',
    shortDesc:
      '45 saniyə ərzində bəzəkli toy karvanına çat və 3 saniyə yanında sür!',
    details: [
      '120m öndə hərəkət edən lentli və güllü bəzəkli toy maşınını yaxala.',
      'Karvanın yanında 3 saniyə sabit qal — keçib getsən yavaşla və yenidən qoşul!',
      'Tamamlama mükafatı: +800 Qəpik və +3 Qara Qızıl (istənilən vaxt təkrar oyna).',
    ],
    coinRewardLabel: '+800 Qəpik',
    blackGoldRewardLabel: '+3 Qara Qızıl',
    accentColor: '#F59E0B',
    borderColor: 'rgba(245, 158, 11, 0.62)',
    badgeBg: 'rgba(120, 53, 15, 0.72)',
  },
];

interface EventsScreenProps {
  profile: SavedProfile;
  onStartMission: (missionId: MissionId) => void;
  onChangeVehicle: () => void;
  onOpenSettings: () => void;
  onReturnHome: () => void;
}

/**
 * Dedicated "Etkinliklər" (Events / Yerli Missiyalar) screen showcasing
 * Azerbaijani special modes in clean, expandable cards.
 */
export const EventsScreen: React.FC<EventsScreenProps> = ({
  profile,
  onStartMission,
  onChangeVehicle,
  onOpenSettings,
  onReturnHome,
}) => {
  const insets = useSafeAreaInsets();
  const [expandedId, setExpandedId] = useState<MissionId | null>(null);

  const activeVehicle = getVehicleById(profile.selectedVehicleId);
  const dailyMissionStatus = getDailyMissionRewardStatus(profile);
  const padTop = Math.max(insets.top, 10);
  const padBottom = Math.max(insets.bottom, 14);
  const padSide = Math.max(insets.left, insets.right, 18);

  return (
    <ImageBackground
      source={UI_ASSETS.bgGarage}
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
        {/* TOP HEADER */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ana Menyu"
              onPress={onReturnHome}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.backBtnText}>← Ana Menyu</Text>
            </Pressable>
            <View>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.headerTitle}>ETKİNLİKLƏR</Text>
                <View
                  style={[
                    styles.dailyCapBadge,
                    !dailyMissionStatus.hasFullReward &&
                      styles.dailyCapBadgeReduced,
                  ]}
                >
                  <Text
                    style={[
                      styles.dailyCapBadgeText,
                      !dailyMissionStatus.hasFullReward &&
                        styles.dailyCapBadgeTextReduced,
                    ]}
                  >
                    {dailyMissionStatus.hasFullReward
                      ? `🎁 Gündəlik Tam Mükafat: ${dailyMissionStatus.remainingFull}/${dailyMissionStatus.limit}`
                      : `⏳ Gündəlik Tam Mükafat: 0/${dailyMissionStatus.limit} (35% Qəpik)`}
                  </Text>
                </View>
              </View>
              <Text style={styles.headerSubtitle}>
                {dailyMissionStatus.hasFullReward
                  ? 'İlk 3 tamamlama 100% Qəpik + Qara Qızıl verir · Hər gün yenilənir'
                  : 'Bu günün tam mükafatları alındı — etkinliklər sərbəst oynanılır (35% qəpik)'}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Maşın dəyiş"
              onPress={onChangeVehicle}
              style={({ pressed }) => [
                styles.activeCarPill,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.miniCarFrame}>
                <VehicleCompositePreview
                  vehicleId={activeVehicle.id}
                  width={44}
                  showDriver={false}
                />
              </View>
              <Text style={styles.activeCarName} numberOfLines={1}>
                {activeVehicle.name}
              </Text>
              <Text style={styles.changeCarHint}>↻</Text>
            </Pressable>

            <View style={styles.walletPill}>
              <Image
                source={UI_ASSETS.pickupCoin}
                fadeDuration={0}
                resizeMode="contain"
                style={styles.walletCoinIcon}
              />
              <Text style={styles.walletText}>{profile.totalCoins}</Text>
            </View>

            <View
              accessibilityLabel="Qara Qızıl"
              style={[
                styles.walletPill,
                {
                  backgroundColor: 'rgba(14, 17, 23, 0.9)',
                  borderColor: 'rgba(245, 158, 11, 0.65)',
                },
              ]}
            >
              <BlackGoldIcon size={16} />
              <Text style={[styles.walletText, { color: '#FEF08A' }]}>
                {profile.blackGold}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ayarlar"
              onPress={onOpenSettings}
              style={({ pressed }) => [
                styles.settingsIconBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.settingsIconText}>⚙</Text>
            </Pressable>
          </View>
        </View>

        {/* EVENTS CARDS BODY */}
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.cardsGrid}
          showsVerticalScrollIndicator={false}
        >
          {EVENTS_CATALOG.map((ev) => {
            const isDone = profile.completedMissions.includes(ev.id);
            const isExpanded = expandedId === ev.id;

            return (
              <View
                key={ev.id}
                style={[styles.eventCard, { borderColor: ev.borderColor }]}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.cardTitleGroup}>
                    <View
                      style={[
                        styles.emojiBadge,
                        { backgroundColor: ev.badgeBg, borderColor: ev.borderColor },
                      ]}
                    >
                      <Text style={styles.cardEmoji}>{ev.emoji}</Text>
                    </View>
                    <View style={{ flexShrink: 1 }}>
                      <View style={styles.tagRow}>
                        <Text style={[styles.eventTag, { color: ev.accentColor }]}>
                          {ev.tag}
                        </Text>
                        {isDone ? (
                          <View style={styles.doneBadge}>
                            <Text style={styles.doneBadgeText}>✓ TAMAMLANDI</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.cardTitle}>{ev.title}</Text>
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={isExpanded ? 'Qısa göstər' : 'Ətraflı göstər'}
                    onPress={() =>
                      setExpandedId((prev) => (prev === ev.id ? null : ev.id))
                    }
                    style={({ pressed }) => [
                      styles.expandBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.expandBtnText}>
                      {isExpanded ? 'Qısa ▴' : 'Ətraflı ▾'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.cardDesc}>{ev.shortDesc}</Text>

                {isExpanded ? (
                  <View style={styles.detailsBox}>
                    {ev.details.map((line, idx) => (
                      <Text key={idx} style={styles.detailBullet}>
                        • {line}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.rewardBox}>
                  <Text style={styles.rewardLabel}>
                    {dailyMissionStatus.hasFullReward
                      ? 'MÜKAFAT (100% TAM)'
                      : 'MÜKAFAT (35% GÜNDƏLİK REJİM)'}
                  </Text>
                  <View style={styles.rewardValuesRow}>
                    <View style={styles.coinRewardPill}>
                      <Image
                        source={UI_ASSETS.pickupCoin}
                        fadeDuration={0}
                        resizeMode="contain"
                        style={styles.rewardCoinIcon}
                      />
                      <Text style={styles.coinRewardText}>
                        {dailyMissionStatus.hasFullReward
                          ? ev.coinRewardLabel
                          : ev.id === 'mission_watermelon'
                            ? '+315 Qəpik-ə qədər'
                            : '+280 Qəpik'}
                      </Text>
                    </View>
                    {dailyMissionStatus.hasFullReward ? (
                      <View style={styles.bgRewardPill}>
                        <BlackGoldIcon size={14} />
                        <Text style={styles.bgRewardText}>
                          {ev.blackGoldRewardLabel}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${ev.title} Başla`}
                  onPress={() => onStartMission(ev.id)}
                  style={({ pressed }) => [
                    styles.startBtn,
                    { backgroundColor: ev.accentColor },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.startBtnText}>Başla ▶</Text>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#1E2538',
  },
  safeContainer: {
    flex: 1,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(13, 19, 32, 0.84)',
    borderColor: 'rgba(196, 214, 238, 0.34)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderColor: 'rgba(206, 224, 246, 0.36)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  backBtnText: {
    color: '#F8FAFC',
    fontSize: 11.5,
    fontWeight: '800',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerTitle: {
    color: '#FDE047',
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  dailyCapBadge: {
    backgroundColor: 'rgba(20, 83, 45, 0.78)',
    borderColor: 'rgba(74, 222, 128, 0.68)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  dailyCapBadgeReduced: {
    backgroundColor: 'rgba(120, 53, 15, 0.72)',
    borderColor: 'rgba(251, 191, 36, 0.65)',
  },
  dailyCapBadgeText: {
    color: '#BBF7D0',
    fontSize: 10.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  dailyCapBadgeTextReduced: {
    color: '#FDE68A',
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  activeCarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.88)',
    borderColor: 'rgba(148, 163, 184, 0.4)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: 165,
  },
  miniCarFrame: {
    width: 44,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  activeCarName: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
    flexShrink: 1,
  },
  changeCarHint: {
    color: '#7DD3FC',
    fontSize: 12,
    fontWeight: '900',
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(247, 183, 49, 0.2)',
    borderColor: 'rgba(247, 183, 49, 0.65)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    gap: 5,
  },
  walletCoinIcon: {
    width: 17,
    height: 17,
  },
  walletText: {
    color: '#FFE07D',
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  settingsIconBtn: {
    width: 32,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderColor: 'rgba(206, 224, 246, 0.34)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIconText: {
    color: '#F8FAFC',
    fontSize: 15,
  },
  bodyScroll: {
    flex: 1,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    alignItems: 'stretch',
    paddingVertical: 4,
  },
  eventCard: {
    flex: 1,
    minWidth: 280,
    maxWidth: 420,
    backgroundColor: 'rgba(13, 21, 38, 0.92)',
    borderWidth: 1.6,
    borderRadius: 16,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  emojiBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEmoji: {
    fontSize: 24,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  eventTag: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  doneBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    borderColor: 'rgba(74, 222, 128, 0.65)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  doneBadgeText: {
    color: '#86EFAC',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '900',
    marginTop: 1,
  },
  expandBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(148, 163, 184, 0.35)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  expandBtnText: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '800',
  },
  cardDesc: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  detailsBox: {
    backgroundColor: 'rgba(10, 16, 30, 0.85)',
    borderColor: 'rgba(148, 163, 184, 0.22)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  detailBullet: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  rewardBox: {
    backgroundColor: 'rgba(10, 15, 28, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 5,
  },
  rewardLabel: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  rewardValuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  coinRewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rewardCoinIcon: {
    width: 15,
    height: 15,
  },
  coinRewardText: {
    color: '#FDE047',
    fontSize: 12.5,
    fontWeight: '900',
  },
  bgRewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14, 17, 23, 0.9)',
    borderColor: 'rgba(245, 158, 11, 0.55)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  bgRewardText: {
    color: '#FEF08A',
    fontSize: 11.5,
    fontWeight: '900',
  },
  startBtn: {
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    color: '#0B1324',
    fontSize: 14.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
});
