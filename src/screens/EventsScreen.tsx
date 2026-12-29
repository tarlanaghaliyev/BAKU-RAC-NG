import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  ImageBackground,
  Platform,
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
import { MAPS } from '../data/maps';
import {
  REGIONAL_CARGOS,
  TOUR_MILESTONE_CHESTS,
  TOUR_STAGES,
  getTotalTourStars,
} from '../data/tour';
import {
  QARPIZ_CARGO_ROSTER,
  getDefaultQarpizVehicleId,
  getVehicleById,
} from '../data/vehicles';
import { MAPS_ART_DATA } from '../game/mapsArtData';
import type {
  CargoType,
  MissionId,
  SavedProfile,
  TourStageId,
  VehicleId,
} from '../types/game';
import { getDailyMissionRewardStatus } from '../utils/storage';

const MELON_STAR_MILESTONES = [10, 25, 50] as const;

interface EventsScreenProps {
  profile: SavedProfile;
  onStartFreeDrive: () => void;
  onStartMission: (
    missionId: MissionId,
    overrideVehicleId?: VehicleId,
    isTestDrive?: boolean,
    cargoType?: CargoType
  ) => void;
  onStartTourStage: (stageId: TourStageId) => void;
  onClaimTourChest: (starsRequired: number) => void;
  onChangeVehicle: () => void;
  onOpenSettings: () => void;
  onReturnHome: () => void;
}

/**
 * Clean Swipeable Mode Selector ("Sərbəst Sürüş" · "🗺️ Azərbaycan Turu" · "🍉 Yük Yolu" · "🎊 Toy Karvanı").
 * Supports mobile touch swipe AND desktop ◀ / ▶ buttons, mouse wheel, drag, and Arrow keys.
 */
export const EventsScreen: React.FC<EventsScreenProps> = ({
  profile,
  onStartFreeDrive,
  onStartMission,
  onStartTourStage,
  onClaimTourChest,
  onChangeVehicle,
  onOpenSettings,
  onReturnHome,
}) => {
  const insets = useSafeAreaInsets();
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollXRef = useRef(0);
  const [selectedCargoId, setSelectedCargoId] = useState<VehicleId>(() =>
    getDefaultQarpizVehicleId(
      profile.selectedVehicleId,
      profile.unlockedVehicles
    )
  );
  const [selectedCargoType, setSelectedCargoType] =
    useState<CargoType>('watermelon');
  const selectedCargoUnlocked =
    profile.unlockedVehicles.includes(selectedCargoId);
  const totalTourStars = getTotalTourStars(profile.tourStarsByStage);

  const activeVehicle = getVehicleById(profile.selectedVehicleId);
  const dailyMissionStatus = getDailyMissionRewardStatus(profile);
  const totalDelivered = profile.watermelonTotalDelivered;
  const bestDelivered = profile.watermelonBestDelivered;
  const earnedStars = MELON_STAR_MILESTONES.filter(
    (m) => totalDelivered >= m
  ).length;
  const totalBestAcrossMaps = MAPS.reduce(
    (maxD, m) => Math.max(maxD, profile.bestDistanceByMap[m.id] ?? 0),
    0
  );

  const padTop = Math.max(insets.top, 10);
  const padBottom = Math.max(insets.bottom, 14);
  const padSide = Math.max(insets.left, insets.right, 18);

  const scrollCarouselBy = (deltaPx: number) => {
    const nextX = Math.max(0, scrollXRef.current + deltaPx);
    scrollXRef.current = nextX;
    carouselRef.current?.scrollTo({ x: nextX, animated: true });
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        scrollCarouselBy(340);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        scrollCarouselBy(-340);
      }
    };

    const rawNode = (
      carouselRef.current as unknown as {
        getScrollableNode?: () => HTMLElement | null;
      } | null
    )?.getScrollableNode?.();

    let isDragging = false;
    let startPageX = 0;
    let startScrollLeft = 0;
    let didDrag = false;

    const onWheel = (e: WheelEvent) => {
      if (!rawNode) return;
      const delta =
        Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta !== 0) {
        e.preventDefault();
        rawNode.scrollLeft += delta * 1.15;
        scrollXRef.current = rawNode.scrollLeft;
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!rawNode || e.button !== 0) return;
      isDragging = true;
      didDrag = false;
      startPageX = e.pageX;
      startScrollLeft = rawNode.scrollLeft;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging || !rawNode) return;
      const dx = e.pageX - startPageX;
      if (Math.abs(dx) > 6) didDrag = true;
      if (didDrag) {
        e.preventDefault();
        rawNode.scrollLeft = startScrollLeft - dx;
        scrollXRef.current = rawNode.scrollLeft;
      }
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (didDrag) {
        e.preventDefault();
        e.stopPropagation();
        didDrag = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    if (rawNode) {
      rawNode.addEventListener('wheel', onWheel, { passive: false });
      rawNode.addEventListener('mousedown', onMouseDown);
      rawNode.addEventListener('click', onClickCapture, true);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (rawNode) {
        rawNode.removeEventListener('wheel', onWheel);
        rawNode.removeEventListener('mousedown', onMouseDown);
        rawNode.removeEventListener('click', onClickCapture, true);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      }
    };
  }, []);

  const weddingDone = profile.completedMissions.includes('mission_wedding');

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
                <Text style={styles.headerTitle}>REJİMLƏR</Text>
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
                3 Oyun Rejimi: Sərbəst Sürüş · 🍉 Qarpız Yolu · 🎊 Toy Karvanı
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

        {/* SWIPEABLE 3-MODE CAROUSEL */}
        <View style={styles.carouselTrackBox}>
          <ScrollView
            ref={carouselRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={316}
            snapToAlignment="start"
            scrollEventThrottle={16}
            onScroll={(e) => {
              scrollXRef.current = e.nativeEvent.contentOffset.x;
            }}
            contentContainerStyle={styles.carouselContent}
          >
            {/* MODE 1: SƏRBƏST SÜRÜŞ */}
            <View
              style={[
                styles.modeCard,
                { borderColor: 'rgba(56, 189, 248, 0.62)' },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardTitleGroup}>
                  <View
                    style={[
                      styles.emojiBadge,
                      {
                        backgroundColor: 'rgba(12, 74, 110, 0.78)',
                        borderColor: 'rgba(56, 189, 248, 0.62)',
                      },
                    ]}
                  >
                    <Text style={styles.cardEmoji}>🏁</Text>
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={[styles.modeTag, { color: '#38BDF8' }]}>
                      KLASSİK RALLİ
                    </Text>
                    <Text style={styles.cardTitle}>Sərbəst Sürüş</Text>
                  </View>
                </View>
              </View>

              <View style={styles.modeBannerFrame}>
                <Image
                  source={{
                    uri:
                      MAPS_ART_DATA[profile.selectedMapId] ??
                      MAPS_ART_DATA.map_bulvar,
                  }}
                  fadeDuration={0}
                  resizeMode="cover"
                  style={styles.modeBannerImg}
                />
                <View style={styles.modeBannerOverlay}>
                  <Text style={styles.modeBannerBadge}>
                    9 Azərbaycan Xəritəsi · 17 Maşın
                  </Text>
                </View>
              </View>

              <Text style={styles.cardDesc} numberOfLines={2}>
                Bütün 9 Azərbaycan yolunda rekord qır, radarları alovlandır və
                yeni maşınlar aç!
              </Text>

              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>ƏN YÜKSƏK REKORD</Text>
                <View style={styles.infoValuesRow}>
                  <Image
                    source={UI_ASSETS.recordMedal}
                    fadeDuration={0}
                    resizeMode="contain"
                    style={styles.smallIcon}
                  />
                  <Text style={styles.highlightVal}>
                    {totalBestAcrossMaps} m
                  </Text>
                  <Text style={styles.mutedVal}>
                    · {profile.unlockedMaps.length}/{MAPS.length} xəritə açıq
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sərbəst Sürüş Başla"
                onPress={onStartFreeDrive}
                style={({ pressed }) => [
                  styles.startBtn,
                  { backgroundColor: '#38BDF8' },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.startBtnText}>Maşın & Xəritə Seç ▶</Text>
              </Pressable>
            </View>

            {/* MODE 2: 🗺️ AZƏRBAYCAN TURU (5-STAGE STAR-PROGRESSION CAMPAIGN) */}
            <View
              style={[
                styles.modeCard,
                {
                  width: 342,
                  borderColor: 'rgba(56, 189, 248, 0.78)',
                  backgroundColor: 'rgba(11, 22, 42, 0.95)',
                },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardTitleGroup}>
                  <View
                    style={[
                      styles.emojiBadge,
                      {
                        backgroundColor: 'rgba(12, 74, 110, 0.85)',
                        borderColor: 'rgba(125, 211, 252, 0.75)',
                      },
                    ]}
                  >
                    <Text style={styles.cardEmoji}>🗺️</Text>
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <View style={styles.tagRow}>
                      <Text style={[styles.modeTag, { color: '#7DD3FC' }]}>
                        5 MƏRHƏLƏLİ KAMPANİYA
                      </Text>
                      <View style={styles.starCountPill}>
                        <Text style={styles.starCountText}>
                          ★ {totalTourStars}/15
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.cardTitle}>Azərbaycan Turu</Text>
                  </View>
                </View>
              </View>

              {/* Claimable 3★ / 9★ / 15★ Tour Milestone Chests */}
              <View style={styles.tourChestRow}>
                {TOUR_MILESTONE_CHESTS.map((chest) => {
                  const claimed = (profile.claimedTourChests ?? []).includes(
                    chest.starsRequired
                  );
                  const ready = totalTourStars >= chest.starsRequired && !claimed;
                  return (
                    <Pressable
                      key={chest.starsRequired}
                      accessibilityRole="button"
                      disabled={!ready}
                      onPress={() => onClaimTourChest(chest.starsRequired)}
                      style={({ pressed }) => [
                        styles.tourChestChip,
                        claimed && styles.tourChestChipClaimed,
                        ready && styles.tourChestChipReady,
                        pressed && ready && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tourChestText,
                          ready && { color: '#FEF08A' },
                          claimed && { color: '#86EFAC' },
                        ]}
                      >
                        {claimed
                          ? `✓ ${chest.starsRequired}★`
                          : ready
                            ? `🎁 ${chest.starsRequired}★ Al!`
                            : `🔒 ${chest.starsRequired}★`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* 5 Progressive Azerbaijan Tour Stages */}
              <View style={styles.tourStagesList}>
                {TOUR_STAGES.map((stage) => {
                  const unlocked = totalTourStars >= stage.unlockStars;
                  const earned = Math.max(
                    0,
                    Math.min(3, profile.tourStarsByStage?.[stage.id] ?? 0)
                  );
                  return (
                    <Pressable
                      key={stage.id}
                      accessibilityRole="button"
                      accessibilityLabel={stage.title}
                      disabled={!unlocked}
                      onPress={() => onStartTourStage(stage.id)}
                      style={({ pressed }) => [
                        styles.tourStageRow,
                        !unlocked && styles.tourStageRowLocked,
                        pressed && unlocked && styles.pressed,
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.tourStageTitle,
                            !unlocked && { color: '#94A3B8' },
                          ]}
                          numberOfLines={1}
                        >
                          {stage.order}. {stage.title}
                        </Text>
                        <Text style={styles.tourStageTargets} numberOfLines={1}>
                          {unlocked
                            ? `★${stage.starTargets[0]}m · ★★${stage.starTargets[1]}m · ★★★${stage.starTargets[2]}m`
                            : `🔒 ${stage.unlockStars} ★ ilə açılır`}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.tourStageStars,
                          !unlocked && { color: '#64748B' },
                        ]}
                      >
                        {unlocked
                          ? `${'★'.repeat(earned)}${'☆'.repeat(3 - earned)} ▶`
                          : '🔒'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* MODE 3: 🍉 QARPIZ / YÜK YOLU (REGIONAL CARGOES + 3 CARGO VEHICLES) */}
            <View
              style={[
                styles.modeCard,
                styles.modeCardFeatured,
                { width: 322, borderColor: 'rgba(34, 197, 94, 0.78)' },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardTitleGroup}>
                  <View
                    style={[
                      styles.emojiBadge,
                      {
                        backgroundColor: 'rgba(20, 83, 45, 0.85)',
                        borderColor: 'rgba(74, 222, 128, 0.72)',
                      },
                    ]}
                  >
                    <Text style={styles.cardEmoji}>
                      {selectedCargoType === 'novruz_xonca'
                        ? '🌿'
                        : selectedCargoType === 'pomegranate'
                          ? '🔴'
                          : '🍉'}
                    </Text>
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <View style={styles.tagRow}>
                      <Text style={[styles.modeTag, { color: '#4ADE80' }]}>
                        REGİONAL YÜK DAŞIMA
                      </Text>
                      <View style={styles.starCountPill}>
                        <Text style={styles.starCountText}>
                          {'★'.repeat(earnedStars)}
                          {'☆'.repeat(3 - earnedStars)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.cardTitle}>Qarpız & Yük Yolu</Text>
                  </View>
                </View>
              </View>

              {/* 3 Authentic Azerbaijani Cargo Types (Sabirabad Qarpızı 1x · Göyçay Narı 1.5x · VIP Novruz Xonçası 3x) */}
              <View style={styles.cargoTypeRow}>
                {REGIONAL_CARGOS.map((cg) => {
                  const active = selectedCargoType === cg.id;
                  return (
                    <Pressable
                      key={cg.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${cg.name} (${cg.badgeText})`}
                      onPress={() => setSelectedCargoType(cg.id)}
                      style={({ pressed }) => [
                        styles.cargoTypeChip,
                        active && {
                          borderColor: cg.accentColor,
                          backgroundColor: 'rgba(15, 32, 52, 0.96)',
                          borderWidth: 1.6,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.cargoTypeName} numberOfLines={1}>
                        {cg.emoji} {cg.shortName}
                      </Text>
                      <Text
                        style={[styles.cargoTypeMult, { color: cg.accentColor }]}
                      >
                        {cg.badgeText}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Dedicated 3-Vehicle Cargo Selector (4 / 8 / 20) */}
              <View style={styles.cargoRosterRow}>
                {QARPIZ_CARGO_ROSTER.map((cargo) => {
                  const isSel = selectedCargoId === cargo.vehicleId;
                  const isUnlocked = profile.unlockedVehicles.includes(
                    cargo.vehicleId
                  );
                  return (
                    <Pressable
                      key={cargo.vehicleId}
                      accessibilityRole="button"
                      accessibilityLabel={`${cargo.shortLabel} (${cargo.capacity})`}
                      onPress={() => setSelectedCargoId(cargo.vehicleId)}
                      style={({ pressed }) => [
                        styles.cargoChip,
                        isSel && styles.cargoChipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.cargoPreviewWrap}>
                        <VehicleCompositePreview
                          vehicleId={cargo.vehicleId}
                          width={54}
                          showDriver={false}
                        />
                      </View>
                      <Text style={styles.cargoName} numberOfLines={1}>
                        {cargo.shortLabel}
                      </Text>
                      <View style={styles.cargoCapRow}>
                        <Text style={styles.cargoCapText}>
                          {selectedCargoType === 'novruz_xonca'
                            ? '🌿 1 VIP'
                            : selectedCargoType === 'pomegranate'
                              ? `🔴 ${cargo.capacity}`
                              : `🍉 ${cargo.capacity}`}
                        </Text>
                        {!isUnlocked ? (
                          <Text style={styles.cargoLockTag}>Test</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Best Delivered + 3-Star Milestones (10 / 25 / 50) */}
              <View style={styles.infoBox}>
                <View style={styles.melonStatsTop}>
                  <Text style={styles.infoLabel}>
                    ƏN YAXŞI: 🍉 {bestDelivered} · CƏMİ: {totalDelivered}
                  </Text>
                  <Text style={styles.capMiniText}>
                    {dailyMissionStatus.hasFullReward
                      ? `Tam: ${dailyMissionStatus.remainingFull}/${dailyMissionStatus.limit}`
                      : '35% rejim'}
                  </Text>
                </View>
                <View style={styles.starsRow}>
                  {MELON_STAR_MILESTONES.map((target, idx) => {
                    const reached = totalDelivered >= target;
                    return (
                      <View
                        key={target}
                        style={[
                          styles.starMilestoneChip,
                          reached && styles.starMilestoneChipDone,
                        ]}
                      >
                        <Text
                          style={[
                            styles.starMilestoneText,
                            reached && styles.starMilestoneTextDone,
                          ]}
                        >
                          {'★'.repeat(idx + 1)} {target}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Yük Yolu Başla"
                onPress={() =>
                  onStartMission(
                    'mission_watermelon',
                    selectedCargoId,
                    !selectedCargoUnlocked,
                    selectedCargoType
                  )
                }
                style={({ pressed }) => [
                  styles.startBtn,
                  {
                    backgroundColor: selectedCargoUnlocked
                      ? '#22C55E'
                      : '#F59E0B',
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.startBtnText}>
                  {selectedCargoUnlocked
                    ? `${
                        selectedCargoType === 'novruz_xonca'
                          ? '🌿 Xonça ilə Çıx ▶'
                          : selectedCargoType === 'pomegranate'
                            ? '🔴 Nar Yığmağa Çıx ▶'
                            : '🍉 Yola Çıx ▶'
                      }`
                    : '🍉 Test Sürüşü ▶'}
                </Text>
              </Pressable>
            </View>

            {/* MODE 3: 🎊 TOY KARVANI (3-VEHICLE CONVOY & ŞƏNLİK METER) */}
            <View
              style={[
                styles.modeCard,
                { borderColor: 'rgba(245, 158, 11, 0.68)' },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardTitleGroup}>
                  <View
                    style={[
                      styles.emojiBadge,
                      {
                        backgroundColor: 'rgba(120, 53, 15, 0.78)',
                        borderColor: 'rgba(245, 158, 11, 0.68)',
                      },
                    ]}
                  >
                    <Text style={styles.cardEmoji}>🎊</Text>
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <View style={styles.tagRow}>
                      <Text style={[styles.modeTag, { color: '#F59E0B' }]}>
                        3 MAŞINLI KARVAN
                      </Text>
                      {weddingDone || profile.weddingVictories > 0 ? (
                        <View style={styles.doneBadge}>
                          <Text style={styles.doneBadgeText}>
                            🏆 QƏLƏBƏ: {Math.max(profile.weddingVictories, weddingDone ? 1 : 0)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.cardTitle}>Toy Karvanı</Text>
                  </View>
                </View>
              </View>

              <View style={styles.modeBannerFrame}>
                <Image
                  source={{ uri: MAPS_ART_DATA.map_dagustu }}
                  fadeDuration={0}
                  resizeMode="cover"
                  style={styles.modeBannerImg}
                />
                <View style={styles.modeBannerOverlay}>
                  <Text style={styles.modeBannerBadge}>
                    Gəlin Maşını · Güllü 07 · Zurna-Nağara
                  </Text>
                </View>
              </View>

              <Text style={styles.cardDesc} numberOfLines={2}>
                3 maşınlı toy karvanına qoşul! Yaxınlıqda sür, fənd və Çay Nitro
                ilə ŞƏNLİK barını 100% doldur!
              </Text>

              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>
                  {dailyMissionStatus.hasFullReward
                    ? 'MÜKAFAT (100% TAM)'
                    : 'MÜKAFAT (35% GÜNDƏLİK REJİM)'}
                </Text>
                <View style={styles.rewardLine}>
                  <View style={styles.coinRewardPill}>
                    <Image
                      source={UI_ASSETS.pickupCoin}
                      fadeDuration={0}
                      resizeMode="contain"
                      style={styles.smallIcon}
                    />
                    <Text style={styles.coinRewardText}>
                      {dailyMissionStatus.hasFullReward
                        ? '+850 Qəpik'
                        : '+300 Qəpik'}
                    </Text>
                  </View>
                  {dailyMissionStatus.hasFullReward ? (
                    <View style={styles.bgRewardPill}>
                      <BlackGoldIcon size={13} />
                      <Text style={styles.bgRewardText}>+3 Qara Qızıl</Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Toy Karvanı Başla"
                onPress={() => onStartMission('mission_wedding')}
                style={({ pressed }) => [
                  styles.startBtn,
                  { backgroundColor: '#F59E0B' },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.startBtnText}>🎊 Karvana Qoşul ▶</Text>
              </Pressable>
            </View>
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sola sürüşdür"
            onPress={() => scrollCarouselBy(-320)}
            style={({ pressed }) => [
              styles.carouselArrowBtn,
              styles.carouselArrowLeft,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.carouselArrowText}>◀</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sağa sürüşdür"
            onPress={() => scrollCarouselBy(320)}
            style={({ pressed }) => [
              styles.carouselArrowBtn,
              styles.carouselArrowRight,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.carouselArrowText}>▶</Text>
          </Pressable>
        </View>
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
    gap: 8,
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
    flexShrink: 1,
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
    maxWidth: 158,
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
  carouselTrackBox: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  carouselContent: {
    alignItems: 'stretch',
    paddingHorizontal: 36,
    paddingVertical: 4,
    gap: 14,
  },
  modeCard: {
    width: 302,
    backgroundColor: 'rgba(13, 21, 38, 0.93)',
    borderWidth: 1.7,
    borderRadius: 16,
    padding: 13,
    justifyContent: 'space-between',
    gap: 8,
  },
  modeCardFeatured: {
    backgroundColor: 'rgba(11, 26, 36, 0.95)',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  emojiBadge: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEmoji: {
    fontSize: 21,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  modeTag: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.85,
  },
  starCountPill: {
    backgroundColor: 'rgba(250, 204, 21, 0.16)',
    borderColor: 'rgba(250, 204, 21, 0.55)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  starCountText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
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
    fontSize: 9.5,
    fontWeight: '900',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 17.5,
    fontWeight: '900',
  },
  modeBannerFrame: {
    height: 66,
    borderRadius: 10,
    overflow: 'hidden',
    borderColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    position: 'relative',
  },
  modeBannerImg: {
    width: '100%',
    height: '100%',
  },
  modeBannerOverlay: {
    position: 'absolute',
    left: 6,
    bottom: 5,
    backgroundColor: 'rgba(10, 15, 28, 0.82)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  modeBannerBadge: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  cardDesc: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  infoBox: {
    backgroundColor: 'rgba(10, 15, 28, 0.88)',
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },
  melonStatsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  infoLabel: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.55,
  },
  capMiniText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '900',
  },
  infoValuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  smallIcon: {
    width: 16,
    height: 16,
  },
  highlightVal: {
    color: '#FDE047',
    fontSize: 13.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  mutedVal: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starMilestoneChip: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(148, 163, 184, 0.32)',
    borderWidth: 1,
    borderRadius: 7,
    paddingVertical: 4,
    alignItems: 'center',
  },
  starMilestoneChipDone: {
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    borderColor: 'rgba(250, 204, 21, 0.72)',
  },
  starMilestoneText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '900',
  },
  starMilestoneTextDone: {
    color: '#FEF08A',
  },
  rewardLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  coinRewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
    backgroundColor: 'rgba(14, 17, 23, 0.92)',
    borderColor: 'rgba(245, 158, 11, 0.6)',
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
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    color: '#0B1324',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  carouselArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 38,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(12, 19, 34, 0.88)',
    borderColor: 'rgba(242, 204, 96, 0.62)',
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  carouselArrowLeft: {
    left: 2,
  },
  carouselArrowRight: {
    right: 2,
  },
  carouselArrowText: {
    color: '#FEF08A',
    fontSize: 16,
    fontWeight: '900',
  },
  cargoRosterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  cargoChip: {
    flex: 1,
    backgroundColor: 'rgba(10, 15, 28, 0.85)',
    borderColor: 'rgba(148, 163, 184, 0.3)',
    borderWidth: 1.2,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 5,
    alignItems: 'center',
    gap: 2,
  },
  cargoChipSelected: {
    backgroundColor: 'rgba(20, 83, 45, 0.72)',
    borderColor: '#4ADE80',
    borderWidth: 1.8,
  },
  cargoPreviewWrap: {
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cargoName: {
    color: '#F8FAFC',
    fontSize: 10.5,
    fontWeight: '900',
  },
  cargoCapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cargoCapText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '900',
  },
  cargoLockTag: {
    color: '#FDE047',
    fontSize: 9,
    fontWeight: '900',
    backgroundColor: 'rgba(217, 119, 6, 0.3)',
    borderRadius: 4,
    paddingHorizontal: 3.5,
    paddingVertical: 0.5,
  },
  cargoTypeRow: {
    flexDirection: 'row',
    gap: 5,
  },
  cargoTypeChip: {
    flex: 1,
    backgroundColor: 'rgba(10, 15, 28, 0.85)',
    borderColor: 'rgba(148, 163, 184, 0.28)',
    borderWidth: 1.1,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
    alignItems: 'center',
    gap: 1,
  },
  cargoTypeName: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '900',
  },
  cargoTypeMult: {
    fontSize: 9.5,
    fontWeight: '900',
  },
  tourChestRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tourChestChip: {
    flex: 1,
    backgroundColor: 'rgba(10, 15, 28, 0.84)',
    borderColor: 'rgba(148, 163, 184, 0.3)',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
    alignItems: 'center',
  },
  tourChestChipReady: {
    backgroundColor: 'rgba(180, 83, 9, 0.45)',
    borderColor: '#FDE047',
    borderWidth: 1.5,
  },
  tourChestChipClaimed: {
    backgroundColor: 'rgba(20, 83, 45, 0.45)',
    borderColor: 'rgba(74, 222, 128, 0.65)',
  },
  tourChestText: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '900',
  },
  tourStagesList: {
    gap: 4.5,
  },
  tourStageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: 'rgba(15, 28, 48, 0.9)',
    borderColor: 'rgba(56, 189, 248, 0.42)',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tourStageRowLocked: {
    backgroundColor: 'rgba(10, 15, 28, 0.65)',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    opacity: 0.72,
  },
  tourStageTitle: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '900',
  },
  tourStageTargets: {
    color: '#94A3B8',
    fontSize: 9.2,
    fontWeight: '700',
  },
  tourStageStars: {
    color: '#FDE047',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
});
