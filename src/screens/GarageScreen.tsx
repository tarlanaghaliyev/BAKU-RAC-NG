import React, { useEffect, useState } from 'react';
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
import { AzLicensePlateBadge } from '../components/AzLicensePlateBadge';
import { VehicleCompositePreview } from '../components/VehicleCompositePreview';
import { UI_ASSETS, UPGRADE_ICONS } from '../data/assets';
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

export type GarageTab = 'upgrades' | 'vehicles' | 'maps';

interface GarageScreenProps {
  profile: SavedProfile;
  initialTab?: GarageTab;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectOrUnlockVehicle: (vehicleId: VehicleId) => void;
  onSelectOrUnlockMap: (mapId: MapId) => void;
  onSelectPlate: (plate: LicensePlateId) => void;
  onDrive: () => void;
  onReturnHome: () => void;
}

/** Compact visual stat bar for Sürət / Dartı / Sabitlik in Garage vehicle cards. */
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
          {
            width: `${Math.max(8, Math.min(100, value))}%`,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  </View>
);

/**
 * Pro Baku Garage Screen:
 * - Full-bleed dark-tinted `bg_garage.jpg` workshop atmosphere
 * - Live composed preview of selected vehicle (chassis + driver + wheels) parked on floor bay
 * - Real illustrated upgrade icons (`icon_engine`, `icon_suspension`, `icon_tires`, `icon_fuel`)
 * - Real composed chassis+wheel thumbnails in `Maşınlar`
 * - `Ana Menyu` return button & glowing `SÜR! ▶` launch button
 */
export const GarageScreen: React.FC<GarageScreenProps> = ({
  profile,
  initialTab = 'upgrades',
  onBuyUpgrade,
  onSelectOrUnlockVehicle,
  onSelectOrUnlockMap,
  onSelectPlate,
  onDrive,
  onReturnHome,
}) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<GarageTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const selectedVehicle = getVehicleById(profile.selectedVehicleId);
  const selectedMap = getMapById(profile.selectedMapId);
  const currentUpgrades = profile.upgradesByVehicle[profile.selectedVehicleId];
  const selectedMapBest = profile.bestDistanceByMap[profile.selectedMapId] ?? 0;

  const padTop = Math.max(insets.top, 10);
  const padBottom = Math.max(insets.bottom, 10);
  const padSide = Math.max(insets.left, insets.right, 16);

  const handleCyclePlate = () => {
    const idx = LICENSE_PLATES.indexOf(profile.selectedPlate);
    const next = LICENSE_PLATES[(idx + 1) % LICENSE_PLATES.length];
    onSelectPlate(next);
  };

  return (
    <ImageBackground
      source={UI_ASSETS.bgGarage}
      resizeMode="cover"
      style={styles.background}
    >
      {/* Dark atmospheric workshop tint for legibility while keeping garage lighting visible */}
      <View pointerEvents="none" style={styles.darkTint} />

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
        {/* TOP HEADER BAR */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ana Menyu"
              onPress={onReturnHome}
              style={({ pressed }) => [
                styles.homeButton,
                pressed && styles.pressedScale,
              ]}
            >
              <Text style={styles.homeButtonText}>⌂ Ana Menyu</Text>
            </Pressable>
            <Text style={styles.headerTitle}>QARAJ</Text>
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
                Maşınlar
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
                Xəritələr
              </Text>
            </Pressable>
          </View>

          {/* Right: Coin Wallet + SÜR! */}
          <View style={styles.headerRight}>
            <View style={styles.walletPill}>
              <Image
                source={UI_ASSETS.pickupCoin}
                resizeMode="contain"
                style={styles.walletCoinIcon}
              />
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

        {/* MAIN SPLIT BODY: Left Vehicle Stage + Right Glass Panel */}
        <View style={styles.splitBody}>
          {/* LEFT: Live Selected Vehicle Stage on Garage Floor */}
          <View style={styles.stageColumn}>
            <View style={styles.stageInfoCard}>
              <View style={styles.stageTitleRow}>
                <Text style={styles.stageVehicleTitle} numberOfLines={1}>
                  {selectedVehicle.name}
                </Text>
                <View
                  style={[
                    styles.pillTag,
                    { borderColor: selectedVehicle.accentColor },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillTagText,
                      { color: selectedVehicle.accentColor },
                    ]}
                  >
                    {selectedVehicle.drivetrainLabel}
                  </Text>
                </View>
              </View>
              <Text style={styles.stageMapLine} numberOfLines={1}>
                {selectedMap.name} · Rekord: {selectedMapBest} m
              </Text>
            </View>

            {/* Parked Live Composed Vehicle */}
            <View style={styles.vehicleFloorBay}>
              <VehicleCompositePreview
                vehicleId={profile.selectedVehicleId}
                width={202}
                showDriver
                showShadow
              />
            </View>

            {/* Tappable Custom Azerbaijani License Plate */}
            <View style={styles.stagePlateFooter}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Nömrə nişanını dəyiş"
                onPress={handleCyclePlate}
                style={({ pressed }) => [
                  styles.stagePlateBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                <AzLicensePlateBadge plate={profile.selectedPlate} />
                <Text style={styles.plateHintText}>Nömrəni dəyiş ↻</Text>
              </Pressable>
            </View>
          </View>

          {/* RIGHT: Interactive Dark-Glass Tab Panel */}
          <View style={styles.panelColumn}>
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
                            <View style={styles.upgradeIconWrap}>
                              <Image
                                source={UPGRADE_ICONS[meta.key]}
                                resizeMode="contain"
                                style={styles.upgradeIconImg}
                              />
                            </View>
                            <View style={styles.upgradeTitleGroup}>
                              <View style={styles.upgradeTitleLine}>
                                <Text
                                  style={styles.upgradeTitle}
                                  numberOfLines={1}
                                >
                                  {meta.label}
                                </Text>
                                <Text style={styles.levelBadge}>
                                  Sv. {level}/{MAX_UPGRADE_LEVEL}
                                </Text>
                              </View>
                              <Text
                                style={styles.upgradeDesc}
                                numberOfLines={1}
                              >
                                {meta.shortDesc}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.pipsRow}>
                            {Array.from({ length: MAX_UPGRADE_LEVEL }).map(
                              (_, idx) => (
                                <View
                                  key={idx}
                                  style={[
                                    styles.pip,
                                    idx < level && styles.pipFilled,
                                    idx < level && isMax && styles.pipMax,
                                  ]}
                                />
                              )
                            )}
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
                                !isMax &&
                                  !canAfford &&
                                  styles.buyButtonTextDisabled,
                              ]}
                            >
                              {isMax ? 'MAKSİMUM' : `Yüksəlt · ₼ ${cost}`}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>

                  {/* Compact License Plate Selector Row */}
                  <View style={styles.plateBar}>
                    <Text style={styles.plateBarLabel}>Nömrə:</Text>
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
                    const canUnlock =
                      !unlocked && profile.totalCoins >= veh.unlockCost;

                    return (
                      <View
                        key={veh.id}
                        style={[
                          styles.gridCard,
                          selected && styles.gridCardActive,
                        ]}
                      >
                        <View style={styles.cardHeaderRow}>
                          <View style={styles.vehThumbWrap}>
                            <VehicleCompositePreview
                              vehicleId={veh.id}
                              width={82}
                              showDriver={false}
                            />
                          </View>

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

                        {/* Sürət / Dartı / Sabitlik Stat Bars */}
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
                            pressed &&
                              (unlocked || canUnlock) &&
                              styles.pressedScale,
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionBtnText,
                              selected && styles.actionBtnTextSelected,
                              !unlocked &&
                                !canUnlock &&
                                styles.actionBtnTextLocked,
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
                    const canUnlock =
                      !unlocked && profile.totalCoins >= map.unlockCost;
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
                            pressed &&
                              (unlocked || canUnlock) &&
                              styles.pressedScale,
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionBtnText,
                              selected && styles.actionBtnTextSelected,
                              !unlocked &&
                                !canUnlock &&
                                styles.actionBtnTextLocked,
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
      </View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#111622',
  },
  darkTint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(8, 12, 22, 0.56)',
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
    borderColor: 'rgba(170, 192, 220, 0.25)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  homeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(182, 204, 232, 0.30)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  homeButtonText: {
    color: '#E6EDF3',
    fontSize: 11,
    fontWeight: '800',
  },
  headerTitle: {
    color: '#F2CC60',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 9,
    padding: 3,
    gap: 3,
  },
  tabButton: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 7,
  },
  tabButtonActive: {
    backgroundColor: '#2563EB',
  },
  tabButtonText: {
    color: '#9AA9BC',
    fontSize: 11,
    fontWeight: '800',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(247, 183, 49, 0.16)',
    borderColor: 'rgba(247, 183, 49, 0.52)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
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
  driveButton: {
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 1.2,
    borderRadius: 9,
    paddingHorizontal: 15,
    paddingVertical: 6,
  },
  driveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  pressedScale: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  splitBody: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  stageColumn: {
    flex: 0.37,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  stageInfoCard: {
    width: '100%',
    backgroundColor: 'rgba(13, 19, 32, 0.78)',
    borderColor: 'rgba(170, 192, 220, 0.24)',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 3,
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stageVehicleTitle: {
    color: '#F4F7FB',
    fontSize: 13,
    fontWeight: '900',
    flexShrink: 1,
  },
  stageMapLine: {
    color: '#A5B8CE',
    fontSize: 10,
    fontWeight: '700',
  },
  vehicleFloorBay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  stagePlateFooter: {
    width: '100%',
    alignItems: 'center',
  },
  stagePlateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(13, 19, 32, 0.82)',
    borderColor: 'rgba(170, 192, 220, 0.28)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  plateHintText: {
    color: '#9EB2C9',
    fontSize: 10,
    fontWeight: '700',
  },
  panelColumn: {
    flex: 0.63,
    backgroundColor: 'rgba(13, 19, 32, 0.84)',
    borderColor: 'rgba(170, 192, 220, 0.24)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bodyScroll: {
    flex: 1,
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
    width: '48.7%',
    backgroundColor: 'rgba(255, 255, 255, 0.055)',
    borderColor: 'rgba(164, 186, 214, 0.22)',
    borderWidth: 1,
    borderRadius: 11,
    padding: 8,
    gap: 6,
  },
  upgradeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  upgradeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: 'rgba(10, 16, 28, 0.72)',
    borderColor: 'rgba(164, 186, 214, 0.24)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  upgradeIconImg: {
    width: 30,
    height: 30,
  },
  upgradeTitleGroup: {
    flex: 1,
    gap: 1,
  },
  upgradeTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  upgradeTitle: {
    color: '#F0F4F8',
    fontSize: 12,
    fontWeight: '900',
    flexShrink: 1,
  },
  upgradeDesc: {
    color: '#93A3B8',
    fontSize: 9.5,
    fontWeight: '600',
  },
  levelBadge: {
    color: '#79C0FF',
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pipsRow: {
    flexDirection: 'row',
    gap: 2.5,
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
    backgroundColor: '#2563EB',
    borderRadius: 7,
    paddingVertical: 5.5,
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
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  buyButtonTextMax: {
    color: '#FFD86B',
  },
  buyButtonTextDisabled: {
    color: '#738296',
  },
  plateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(164, 186, 214, 0.18)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 6,
  },
  plateBarLabel: {
    color: '#B5C2D3',
    fontSize: 10.5,
    fontWeight: '800',
  },
  plateChoicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    justifyContent: 'flex-end',
    flex: 1,
  },
  plateChoiceWrap: {
    borderRadius: 6,
    padding: 1.5,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  plateChoiceActive: {
    borderColor: '#F7B731',
    backgroundColor: 'rgba(247, 183, 49, 0.22)',
  },
  twoByTwoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48.7%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(164, 186, 214, 0.22)',
    borderWidth: 1,
    borderRadius: 11,
    padding: 8,
    gap: 6,
    justifyContent: 'space-between',
  },
  gridCardActive: {
    borderColor: '#56D364',
    backgroundColor: 'rgba(46, 160, 67, 0.14)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vehThumbWrap: {
    width: 88,
    height: 56,
    borderRadius: 8,
    backgroundColor: 'rgba(8, 13, 24, 0.72)',
    borderColor: 'rgba(164, 186, 214, 0.20)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mapColorSwatch: {
    width: 10,
    height: 36,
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
    color: '#F4F7FB',
    fontSize: 11.5,
    fontWeight: '900',
    flexShrink: 1,
  },
  cardSubtitle: {
    color: '#9AA9BC',
    fontSize: 10,
    fontWeight: '700',
  },
  cardDescSmall: {
    color: '#A5B4C6',
    fontSize: 9.5,
    lineHeight: 13,
  },
  pillTag: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  pillTagText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  statBarsContainer: {
    gap: 3.5,
  },
  statBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statBarLabel: {
    color: '#9AA9BC',
    fontSize: 9.5,
    fontWeight: '700',
    width: 44,
  },
  statBarTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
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
  },
  miniSpecHighlight: {
    color: '#FFD86B',
    fontSize: 10.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  miniSpecText: {
    color: '#8EA2BA',
    fontSize: 10,
    fontWeight: '700',
  },
  actionBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 7,
    paddingVertical: 6,
    alignItems: 'center',
  },
  actionBtnSelected: {
    backgroundColor: 'rgba(46, 160, 67, 0.22)',
    borderWidth: 1,
    borderColor: '#56D364',
  },
  actionBtnUnlock: {
    backgroundColor: '#D97706',
  },
  actionBtnLocked: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  actionBtnTextSelected: {
    color: '#7EE787',
  },
  actionBtnTextLocked: {
    color: '#738296',
  },
});
