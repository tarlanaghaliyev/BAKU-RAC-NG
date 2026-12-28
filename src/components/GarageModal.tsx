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
  MAX_UPGRADE_LEVEL,
  UPGRADE_META,
  VEHICLES,
  getUpgradeCost,
  getVehicleById,
} from '../data/vehicles';
import type {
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
  onDrive: () => void;
}

/**
 * Clean landscape Qaraj (Garage) screen for Yoxuş.
 * Lets players upgrade Mühərrik / Asqı / Təkər / Çən (Lv 1–10), unlock/switch
 * between Klassik 07 & Dağ Nivası 4x4, unlock/switch Baku maps, and jump
 * straight onto the track via the prominent SÜR! button.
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
  onDrive,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('upgrades');

  if (!visible) return null;

  const selectedVehicle = getVehicleById(profile.selectedVehicleId);
  const selectedMap = getMapById(profile.selectedMapId);
  const currentUpgrades = profile.upgradesByVehicle[profile.selectedVehicleId];

  const padTop = Math.max(topInset, 10);
  const padBottom = Math.max(bottomInset, 10);
  const padSide = Math.max(horizontalInset, 18);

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
          <View style={styles.titleBlock}>
            <Text style={styles.titleText}>QARAJ</Text>
            <Text style={styles.subtitleText} numberOfLines={1}>
              {selectedVehicle.name} · {selectedMap.name}
            </Text>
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

                    {/* 10-pip level bar */}
                    <View style={styles.pipsRow}>
                      {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                        <View
                          key={idx}
                          style={[
                            styles.pip,
                            idx < level && styles.pipFilled,
                            idx < level &&
                              isMax &&
                              styles.pipMax,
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
          ) : null}

          {activeTab === 'vehicles' ? (
            <View style={styles.cardsRow}>
              {VEHICLES.map((veh) => {
                const unlocked = profile.unlockedVehicles.includes(veh.id);
                const selected = profile.selectedVehicleId === veh.id;
                const canUnlock = !unlocked && profile.totalCoins >= veh.unlockCost;
                const vehUpg = profile.upgradesByVehicle[veh.id];
                const totalLevels =
                  vehUpg.engine + vehUpg.suspension + vehUpg.tires + vehUpg.fuel;

                return (
                  <View
                    key={veh.id}
                    style={[
                      styles.selectCard,
                      selected && styles.selectCardActive,
                    ]}
                  >
                    <View style={styles.cardHeaderRow}>
                      <View>
                        <Text style={styles.cardTitle}>{veh.name}</Text>
                        <Text style={styles.cardSubtitle}>{veh.subtitle}</Text>
                      </View>
                      <View
                        style={[
                          styles.pillTag,
                          { borderColor: veh.accentColor },
                        ]}
                      >
                        <Text
                          style={[styles.pillTagText, { color: veh.accentColor }]}
                        >
                          {veh.drivetrainLabel}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cardDesc}>{veh.description}</Text>

                    <View style={styles.miniSpecsRow}>
                      <Text style={styles.miniSpecText}>
                        Sürət: ~{Math.round(veh.baseStats.maxForwardSpeed * 3.6)} km/saat
                      </Text>
                      <Text style={styles.miniSpecText}>
                        Təkmilləşdirmə: {totalLevels}/40
                      </Text>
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
            <View style={styles.cardsRow}>
              {MAPS.map((map) => {
                const unlocked = profile.unlockedMaps.includes(map.id);
                const selected = profile.selectedMapId === map.id;
                const canUnlock = !unlocked && profile.totalCoins >= map.unlockCost;
                const mapBest = profile.bestDistanceByMap[map.id] ?? 0;

                return (
                  <View
                    key={map.id}
                    style={[
                      styles.selectCard,
                      selected && styles.selectCardActive,
                    ]}
                  >
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.cardTitleWrap}>
                        <Text style={styles.cardTitle}>{map.name}</Text>
                        <Text style={styles.cardSubtitle}>{map.subtitle}</Text>
                      </View>
                      <View
                        style={[
                          styles.pillTag,
                          { borderColor: map.accentColor },
                        ]}
                      >
                        <Text
                          style={[styles.pillTagText, { color: map.accentColor }]}
                        >
                          {map.hasXezriWind ? 'XƏZRİ' : 'QÜRUB'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cardDesc}>{map.description}</Text>

                    <View style={styles.miniSpecsRow}>
                      <Text style={styles.miniSpecHighlight}>
                        Rekord: {mapBest} m
                      </Text>
                      <Text style={styles.miniSpecText}>
                        {map.hasXezriWind ? 'Külək zərbələri aktiv' : 'Klassik Bakı yoxuşu'}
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
    backgroundColor: 'rgba(8, 12, 22, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 780,
    flex: 1,
    maxHeight: 356,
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
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  titleBlock: {
    flexShrink: 1,
  },
  titleText: {
    color: '#F2CC60',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  subtitleText: {
    color: '#9BA9BB',
    fontSize: 11,
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  tabButton: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 7,
  },
  tabButtonActive: {
    backgroundColor: '#243147',
  },
  tabButtonText: {
    color: '#8D9BAE',
    fontSize: 12,
    fontWeight: '700',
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
    backgroundColor: 'rgba(247, 183, 49, 0.14)',
    borderColor: 'rgba(247, 183, 49, 0.45)',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 5,
  },
  coinDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F7B731',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinDotText: {
    color: '#3A2200',
    fontSize: 10,
    fontWeight: '900',
  },
  walletText: {
    color: '#FFD86B',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  driveButton: {
    backgroundColor: '#2EA043',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  driveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  pressedScale: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  bodyScroll: {
    flex: 1,
    marginTop: 10,
  },
  bodyContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  upgradesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  upgradeCard: {
    width: '48.8%',
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderColor: 'rgba(154, 174, 200, 0.22)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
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
    fontSize: 14,
    fontWeight: '800',
  },
  upgradeDesc: {
    color: '#8D9BAE',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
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
    height: 6,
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
    borderRadius: 8,
    paddingVertical: 7,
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
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  buyButtonTextMax: {
    color: '#FFD86B',
  },
  buyButtonTextDisabled: {
    color: '#6E7C8F',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  selectCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderColor: 'rgba(154, 174, 200, 0.22)',
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    justifyContent: 'space-between',
    gap: 8,
  },
  selectCardActive: {
    borderColor: '#56D364',
    backgroundColor: 'rgba(46, 160, 67, 0.10)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  cardSubtitle: {
    color: '#9BA9BB',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  pillTag: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  pillTagText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  cardDesc: {
    color: '#C9D3DF',
    fontSize: 12,
    lineHeight: 16,
  },
  miniSpecsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  miniSpecText: {
    color: '#9BA9BB',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  miniSpecHighlight: {
    color: '#FFD86B',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actionBtn: {
    backgroundColor: '#236AD4',
    borderRadius: 8,
    paddingVertical: 9,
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
    fontSize: 13,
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
