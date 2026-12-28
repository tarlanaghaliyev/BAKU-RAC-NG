import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MAPS, getMapById } from '../data/maps';
import {
  LICENSE_PLATES,
  MAX_UPGRADE_LEVEL,
  UPGRADE_META,
  VEHICLES,
  getUpgradeCost,
  getVehicleById,
} from '../data/vehicles';
import type {
  LicensePlateId,
  MapId,
  SavedProfile,
  UpgradeKey,
  VehicleId,
} from '../types/game';

type GarageTab = 'upgrades' | 'vehicles' | 'maps';

interface GarageModalProps {
  visible: boolean;
  profile: SavedProfile;
  topInset: number;
  bottomInset: number;
  horizontalInset: number;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectOrUnlockVehicle: (vehicleId: VehicleId) => void;
  onSelectOrUnlockMap: (mapId: MapId) => void;
  onSelectPlate: (plate: LicensePlateId) => void;
  onDrive: () => void;
}

/** Tiny stylized View silhouette preview badge for each of the 4 Baku vehicles. */
const VehicleMiniPreview: React.FC<{ vehicleId: VehicleId; color: string }> = ({
  vehicleId,
  color,
}) => {
  if (vehicleId === 'courier_moped') {
    return (
      <View style={styles.previewBox}>
        <View style={styles.mopedRow}>
          <View style={styles.mopedCargo} />
          <View style={[styles.mopedFrame, { backgroundColor: color }]} />
        </View>
        <View style={styles.previewWheelsRow}>
          <View style={styles.miniWheelSmall} />
          <View style={styles.miniWheelSmall} />
        </View>
      </View>
    );
  }

  const isTallCab = vehicleId === 'baku_taxi';
  const isSuv = vehicleId === 'niva4x4';

  return (
    <View style={styles.previewBox}>
      <View
        style={[
          styles.previewCabin,
          { backgroundColor: color },
          isTallCab && styles.previewCabinTaxi,
          isSuv && styles.previewCabinSuv,
        ]}
      >
        {isTallCab ? <View style={styles.taxiRoofSign} /> : null}
      </View>
      <View style={[styles.previewChassis, { backgroundColor: color }]} />
      <View style={styles.previewWheelsRow}>
        <View style={[styles.miniWheel, isSuv && styles.miniWheelChunky]} />
        <View style={[styles.miniWheel, isSuv && styles.miniWheelChunky]} />
      </View>
    </View>
  );
};

/** Compact visual stat bar for Sürət / Dartı / Sabitlik in Garage cards. */
const StatMiniBar: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <View style={styles.statBarRow}>
    <Text style={styles.statBarLabel}>{label}</Text>
    <View style={styles.statBarTrack}>
      <View
        style={[
          styles.statBarFill,
          { width: `${Math.max(8, Math.min(100, value))}%`, backgroundColor: color },
        ]}
      />
    </View>
  </View>
);

/** Reusable Azerbaijani License Plate pill (AZ tricolor + plate number). */
export const AzLicensePlateBadge: React.FC<{
  plate: LicensePlateId;
  compact?: boolean;
}> = ({ plate, compact }) => (
  <View style={[styles.azPlate, compact && styles.azPlateCompact]}>
    <View style={styles.azBand}>
      <View style={[styles.azStripe, { backgroundColor: '#00B5E2' }]} />
      <View style={[styles.azStripe, { backgroundColor: '#EF3340' }]} />
      <View style={[styles.azStripe, { backgroundColor: '#509E2F' }]} />
    </View>
    <Text style={[styles.azPlateText, compact && styles.azPlateTextCompact]}>
      {plate}
    </Text>
  </View>
);

/**
 * Clean landscape Qaraj (Garage) screen for Phase 3B:
 * - 4 Vehicles with visual previews + Sürət / Dartı / Sabitlik bars
 * - 4 Upgrades per vehicle (Lv 1–10)
 * - 4 Baku Maps with per-map records
 * - Customizable Azerbaijani License Plate selector (Nömrə nişanı)
 */
export const GarageModal: React.FC<GarageModalProps> = ({
  visible,
  profile,
  topInset,
  bottomInset,
  horizontalInset,
  onBuyUpgrade,
  onSelectOrUnlockVehicle,
  onSelectOrUnlockMap,
  onSelectPlate,
  onDrive,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('upgrades');

  if (!visible) return null;

  const selectedVehicle = getVehicleById(profile.selectedVehicleId);
  const selectedMap = getMapById(profile.selectedMapId);
  const currentUpgrades = profile.upgradesByVehicle[profile.selectedVehicleId];

  const padTop = Math.max(topInset, 10);
  const padBottom = Math.max(bottomInset, 10);
  const padSide = Math.max(horizontalInset, 16);

  const handleCyclePlate = () => {
    const idx = LICENSE_PLATES.indexOf(profile.selectedPlate);
    const next = LICENSE_PLATES[(idx + 1) % LICENSE_PLATES.length];
    onSelectPlate(next);
  };

  return (
    <View
      style={[
        styles.backdrop,
        {
          paddingTop: padTop,
          paddingBottom: padBottom,
          paddingHorizontal: padSide,
        },
      ]}
    >
      <View style={styles.sheet}>
        {/* Header Bar */}
        <View style={styles.header}>
          <View style={styles.titleCluster}>
            <View style={styles.titleBlock}>
              <Text style={styles.titleText}>QARAJ</Text>
              <Text style={styles.subtitleText} numberOfLines={1}>
                {selectedVehicle.name} · {selectedMap.name}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nömrə nişanını dəyiş"
              onPress={handleCyclePlate}
              style={({ pressed }) => [pressed && styles.pressedScale]}
            >
              <AzLicensePlateBadge plate={profile.selectedPlate} compact />
            </Pressable>
          </View>

          {/* Center Tabs */}
          <View style={styles.tabsRow}>
            <Pressable
              onPress={() => setActiveTab('upgrades')}
              style={[
                styles.tabButton,
                activeTab === 'upgrades' && styles.tabButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'upgrades' && styles.tabButtonTextActive,
                ]}
              >
                Təkmilləşdir
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('vehicles')}
              style={[
                styles.tabButton,
                activeTab === 'vehicles' && styles.tabButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'vehicles' && styles.tabButtonTextActive,
                ]}
              >
                Maşınlar (4)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('maps')}
              style={[
                styles.tabButton,
                activeTab === 'maps' && styles.tabButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'maps' && styles.tabButtonTextActive,
                ]}
              >
                Xəritələr (4)
              </Text>
            </Pressable>
          </View>

          {/* Right: Total Coins + SÜR! */}
          <View style={styles.headerRight}>
            <View style={styles.walletPill}>
              <View style={styles.coinDot}>
                <Text style={styles.coinDotText}>₼</Text>
              </View>
              <Text style={styles.walletText}>{profile.totalCoins}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="SÜR!"
              onPress={onDrive}
              style={({ pressed }) => [
                styles.driveButton,
                pressed && styles.pressedScale,
              ]}
            >
              <Text style={styles.driveButtonText}>SÜR! ▶</Text>
            </Pressable>
          </View>
        </View>

        {/* Tab Body */}
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'upgrades' ? (
            <View style={styles.upgradesWrapper}>
              <View style={styles.upgradesGrid}>
                {UPGRADE_META.map((meta) => {
                  const level = currentUpgrades[meta.key];
                  const isMax = level >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(meta.key, level);
                  const canAfford = !isMax && profile.totalCoins >= cost;

                  return (
                    <View key={meta.key} style={styles.upgradeCard}>
                      <View style={styles.upgradeTopRow}>
                        <View style={styles.upgradeTitleGroup}>
                          <Text style={styles.upgradeTitle}>{meta.label}</Text>
                          <Text style={styles.upgradeDesc} numberOfLines={1}>
                            {meta.shortDesc}
                          </Text>
                        </View>
                        <Text style={styles.levelBadge}>
                          Sv. {level}/{MAX_UPGRADE_LEVEL}
                        </Text>
                      </View>

                      <View style={styles.pipsRow}>
                        {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                          <View
                            key={idx}
                            style={[
                              styles.pip,
                              idx < level && styles.pipFilled,
                              idx < level && isMax && styles.pipMax,
                            ]}
                          />
                        ))}
                      </View>

                      <Pressable
                        disabled={!canAfford}
                        onPress={() => onBuyUpgrade(meta.key)}
                        style={({ pressed }) => [
                          styles.buyButton,
                          isMax && styles.buyButtonMax,
                          !isMax && !canAfford && styles.buyButtonDisabled,
                          pressed && canAfford && styles.pressedScale,
                        ]}
                      >
                        <Text
                          style={[
                            styles.buyButtonText,
                            isMax && styles.buyButtonTextMax,
                            !isMax && !canAfford && styles.buyButtonTextDisabled,
                          ]}
                        >
                          {isMax ? 'MAKSİMUM' : `Yüksəlt · ₼ ${cost}`}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              {/* Compact Azerbaijani License Plate (Nömrə nişanı) Selector Bar */}
              <View style={styles.plateBar}>
                <Text style={styles.plateBarLabel}>Nömrə nişanı:</Text>
                <View style={styles.plateChoicesRow}>
                  {LICENSE_PLATES.map((plate) => {
                    const isPicked = profile.selectedPlate === plate;
                    return (
                      <Pressable
                        key={plate}
                        onPress={() => onSelectPlate(plate)}
                        style={({ pressed }) => [
                          styles.plateChoiceWrap,
                          isPicked && styles.plateChoiceActive,
                          pressed && styles.pressedScale,
                        ]}
                      >
                        <AzLicensePlateBadge plate={plate} compact />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}

          {activeTab === 'vehicles' ? (
            <View style={styles.twoByTwoGrid}>
              {VEHICLES.map((veh) => {
                const unlocked = profile.unlockedVehicles.includes(veh.id);
                const selected = profile.selectedVehicleId === veh.id;
                const canUnlock = !unlocked && profile.totalCoins >= veh.unlockCost;

                return (
                  <View
                    key={veh.id}
                    style={[
                      styles.gridCard,
                      selected && styles.gridCardActive,
                    ]}
                  >
                    <View style={styles.cardHeaderRow}>
                      <VehicleMiniPreview
                        vehicleId={veh.id}
                        color={veh.swatchColor}
                      />
                      <View style={styles.cardTitleWrap}>
                        <View style={styles.titlePillRow}>
                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {veh.name}
                          </Text>
                          <View
                            style={[
                              styles.pillTag,
                              { borderColor: veh.accentColor },
                            ]}
                          >
                            <Text
                              style={[
                                styles.pillTagText,
                                { color: veh.accentColor },
                              ]}
                            >
                              {veh.drivetrainLabel}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.cardDescSmall} numberOfLines={2}>
                          {veh.description}
                        </Text>
                      </View>
                    </View>

                    {/* Clean Stat Bars: Sürət / Dartı / Sabitlik */}
                    <View style={styles.statBarsContainer}>
                      <StatMiniBar
                        label="Sürət"
                        value={veh.ratings.speed}
                        color="#58A6FF"
                      />
                      <StatMiniBar
                        label="Dartı"
                        value={veh.ratings.torque}
                        color="#F7B731"
                      />
                      <StatMiniBar
                        label="Sabitlik"
                        value={veh.ratings.stability}
                        color="#56D364"
                      />
                    </View>

                    <Pressable
                      disabled={!unlocked && !canUnlock}
                      onPress={() => onSelectOrUnlockVehicle(veh.id)}
                      style={({ pressed }) => [
                        styles.actionBtn,
                        selected && styles.actionBtnSelected,
                        !unlocked && canUnlock && styles.actionBtnUnlock,
                        !unlocked && !canUnlock && styles.actionBtnLocked,
                        pressed && (unlocked || canUnlock) && styles.pressedScale,
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionBtnText,
                          selected && styles.actionBtnTextSelected,
                          !unlocked && !canUnlock && styles.actionBtnTextLocked,
                        ]}
                      >
                        {selected
                          ? '✓ Seçildi'
                          : unlocked
                          ? 'Seç'
                          : `Kilidi aç · ₼ ${veh.unlockCost}`}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}

          {activeTab === 'maps' ? (
            <View style={styles.twoByTwoGrid}>
              {MAPS.map((map) => {
                const unlocked = profile.unlockedMaps.includes(map.id);
                const selected = profile.selectedMapId === map.id;
                const canUnlock = !unlocked && profile.totalCoins >= map.unlockCost;
                const mapBest = profile.bestDistanceByMap[map.id] ?? 0;

                return (
                  <View
                    key={map.id}
                    style={[
                      styles.gridCard,
                      selected && styles.gridCardActive,
                    ]}
                  >
                    <View style={styles.cardHeaderRow}>
                      <View
                        style={[
                          styles.mapColorSwatch,
                          { backgroundColor: map.accentColor },
                        ]}
                      />
                      <View style={styles.cardTitleWrap}>
                        <View style={styles.titlePillRow}>
                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {map.name}
                          </Text>
                          <View
                            style={[
                              styles.pillTag,
                              { borderColor: map.accentColor },
                            ]}
                          >
                            <Text
                              style={[
                                styles.pillTagText,
                                { color: map.accentColor },
                              ]}
                            >
                              {map.badgeText}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.cardSubtitle} numberOfLines={1}>
                          {map.subtitle}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cardDescSmall} numberOfLines={2}>
                      {map.description}
                    </Text>

                    <View style={styles.miniSpecsRow}>
                      <Text style={styles.miniSpecHighlight}>
                        Rekord: {mapBest} m
                      </Text>
                      <Text style={styles.miniSpecText}>
                        {map.hasXezriWind
                          ? 'Xəzri + Yatmış polis'
                          : map.hasMudPatches
                          ? 'Palçıq + Qayalar'
                          : map.id === 'iceriseher'
                          ? 'Daş döşəmə'
                          : 'Klassik yoxuş'}
                      </Text>
                    </View>

                    <Pressable
                      disabled={!unlocked && !canUnlock}
                      onPress={() => onSelectOrUnlockMap(map.id)}
                      style={({ pressed }) => [
                        styles.actionBtn,
                        selected && styles.actionBtnSelected,
                        !unlocked && canUnlock && styles.actionBtnUnlock,
                        !unlocked && !canUnlock && styles.actionBtnLocked,
                        pressed && (unlocked || canUnlock) && styles.pressedScale,
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionBtnText,
                          selected && styles.actionBtnTextSelected,
                          !unlocked && !canUnlock && styles.actionBtnTextLocked,
                        ]}
                      >
                        {selected
                          ? '✓ Seçildi'
                          : unlocked
                          ? 'Seç'
                          : `Kilidi aç · ₼ ${map.unlockCost}`}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 12, 22, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 800,
    flex: 1,
    maxHeight: 360,
    backgroundColor: '#131926',
    borderColor: 'rgba(154, 174, 200, 0.28)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  titleBlock: {
    flexShrink: 1,
  },
  titleText: {
    color: '#F2CC60',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  subtitleText: {
    color: '#9BA9BB',
    fontSize: 10,
    fontWeight: '600',
  },
  azPlate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#1E2530',
    borderWidth: 1.5,
    borderRadius: 4,
    overflow: 'hidden',
    height: 24,
  },
  azPlateCompact: {
    height: 21,
  },
  azBand: {
    width: 6,
    height: '100%',
    flexDirection: 'column',
  },
  azStripe: {
    flex: 1,
  },
  azPlateText: {
    color: '#11161D',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 6,
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  azPlateTextCompact: {
    fontSize: 10,
    paddingHorizontal: 5,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  tabButton: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  tabButtonActive: {
    backgroundColor: '#243147',
  },
  tabButtonText: {
    color: '#8D9BAE',
    fontSize: 11,
    fontWeight: '700',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(247, 183, 49, 0.14)',
    borderColor: 'rgba(247, 183, 49, 0.45)',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 5,
  },
  coinDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#F7B731',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinDotText: {
    color: '#3A2200',
    fontSize: 9,
    fontWeight: '900',
  },
  walletText: {
    color: '#FFD86B',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  driveButton: {
    backgroundColor: '#2EA043',
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  driveButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  pressedScale: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  bodyScroll: {
    flex: 1,
    marginTop: 8,
  },
  bodyContent: {
    flexGrow: 1,
    paddingBottom: 4,
  },
  upgradesWrapper: {
    gap: 8,
  },
  upgradesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  upgradeCard: {
    width: '48.8%',
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderColor: 'rgba(154, 174, 200, 0.22)',
    borderWidth: 1,
    borderRadius: 11,
    padding: 9,
    gap: 6,
  },
  upgradeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 6,
  },
  upgradeTitleGroup: {
    flex: 1,
  },
  upgradeTitle: {
    color: '#F0F4F8',
    fontSize: 13,
    fontWeight: '800',
  },
  upgradeDesc: {
    color: '#8D9BAE',
    fontSize: 10,
    fontWeight: '500',
  },
  levelBadge: {
    color: '#79C0FF',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pipsRow: {
    flexDirection: 'row',
    gap: 3,
  },
  pip: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  pipFilled: {
    backgroundColor: '#46D160',
  },
  pipMax: {
    backgroundColor: '#F7B731',
  },
  buyButton: {
    backgroundColor: '#236AD4',
    borderRadius: 7,
    paddingVertical: 6,
    alignItems: 'center',
  },
  buyButtonMax: {
    backgroundColor: 'rgba(247, 183, 49, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(247, 183, 49, 0.48)',
  },
  buyButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  buyButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  buyButtonTextMax: {
    color: '#FFD86B',
  },
  buyButtonTextDisabled: {
    color: '#6E7C8F',
  },
  plateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(154, 174, 200, 0.20)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  plateBarLabel: {
    color: '#B8C4D4',
    fontSize: 11,
    fontWeight: '800',
  },
  plateChoicesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  plateChoiceWrap: {
    padding: 2,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'transparent',
    opacity: 0.68,
  },
  plateChoiceActive: {
    borderColor: '#56D364',
    opacity: 1,
  },
  twoByTwoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48.8%',
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderColor: 'rgba(154, 174, 200, 0.22)',
    borderWidth: 1.5,
    borderRadius: 11,
    padding: 9,
    justifyContent: 'space-between',
    gap: 7,
  },
  gridCardActive: {
    borderColor: '#56D364',
    backgroundColor: 'rgba(46, 160, 67, 0.10)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  previewBox: {
    width: 48,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(10, 14, 22, 0.72)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  previewCabin: {
    width: 22,
    height: 8,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    marginBottom: -1,
    alignItems: 'center',
  },
  previewCabinTaxi: {
    width: 26,
    height: 11,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  previewCabinSuv: {
    width: 26,
    height: 9,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  taxiRoofSign: {
    width: 8,
    height: 3,
    backgroundColor: '#FFB703',
    marginTop: -3,
    borderRadius: 1,
  },
  previewChassis: {
    width: 36,
    height: 8,
    borderRadius: 2,
  },
  previewWheelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 28,
    marginTop: -3,
  },
  miniWheel: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1B2028',
    borderColor: '#C8D1DC',
    borderWidth: 1.5,
  },
  miniWheelChunky: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  miniWheelSmall: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#1B2028',
    borderColor: '#C8D1DC',
    borderWidth: 1.5,
  },
  mopedRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  mopedCargo: {
    width: 12,
    height: 11,
    backgroundColor: '#FF6B35',
    borderRadius: 2,
  },
  mopedFrame: {
    width: 18,
    height: 9,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 2,
  },
  mapColorSwatch: {
    width: 10,
    height: 34,
    borderRadius: 5,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  titlePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    flexShrink: 1,
  },
  cardSubtitle: {
    color: '#9BA9BB',
    fontSize: 10,
    fontWeight: '600',
  },
  pillTag: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  pillTagText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  cardDescSmall: {
    color: '#B9C5D4',
    fontSize: 10,
    lineHeight: 13,
  },
  statBarsContainer: {
    gap: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  statBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statBarLabel: {
    color: '#9BA9BB',
    fontSize: 9,
    fontWeight: '700',
    width: 44,
  },
  statBarTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  statBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  miniSpecsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  miniSpecText: {
    color: '#9BA9BB',
    fontSize: 10,
    fontWeight: '700',
  },
  miniSpecHighlight: {
    color: '#FFD86B',
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actionBtn: {
    backgroundColor: '#236AD4',
    borderRadius: 7,
    paddingVertical: 7,
    alignItems: 'center',
  },
  actionBtnSelected: {
    backgroundColor: 'rgba(46, 160, 67, 0.24)',
    borderWidth: 1,
    borderColor: '#56D364',
  },
  actionBtnUnlock: {
    backgroundColor: '#D9821E',
  },
  actionBtnLocked: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actionBtnTextSelected: {
    color: '#7EE787',
  },
  actionBtnTextLocked: {
    color: '#6E7C8F',
  },
});
