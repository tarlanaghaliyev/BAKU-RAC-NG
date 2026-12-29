import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { AzLicensePlateBadge } from '../components/AzLicensePlateBadge';
import { BlackGoldIcon } from '../components/BlackGoldIcon';
import { PlateEditorModal } from '../components/PlateEditorModal';
import { VehicleCompositePreview } from '../components/VehicleCompositePreview';
import { UI_ASSETS, UPGRADE_ICONS } from '../data/assets';
import { MAPS, getMapById } from '../data/maps';
import {
  MAX_UPGRADE_LEVEL,
  UPGRADE_META,
  VEHICLES,
  getUpgradeCost,
  getVehicleById,
} from '../data/vehicles';
import { AUDIO_DATA, VEHICLE_ENGINE_SOUND_MAP } from '../game/audioData';
import { MAPS_ART_DATA } from '../game/mapsArtData';
import type {
  LicensePlateId,
  MapDefinition,
  MapId,
  SavedProfile,
  TestDriveConfig,
  UpgradeKey,
  VehicleDefinition,
  VehicleId,
} from '../types/game';

let webRevCtx: AudioContext | null = null;
const webRevCache: Record<string, AudioBuffer> = {};

function playWebGarageRev(
  key: string,
  uri: string,
  baseP: number,
  maxP: number,
  vol: number
) {
  if (typeof window === 'undefined') return;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AC) return;
  if (!webRevCtx) webRevCtx = new AC();
  const ctx = webRevCtx;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  const playBuf = (buf: AudioBuffer) => {
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 2500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.45, vol * 0.6), now + 0.08);
      g.gain.setValueAtTime(Math.min(0.45, vol * 0.6), now + 0.32);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      const startP = Math.max(0.78, Math.min(1.05, baseP * 0.94));
      const peakP = Math.min(1.52, Math.max(1.18, maxP * 0.72));
      src.playbackRate.setValueAtTime(startP, now);
      src.playbackRate.linearRampToValueAtTime(peakP, now + 0.24);
      src.playbackRate.linearRampToValueAtTime(startP * 0.98, now + 0.55);
      src.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.56);
    } catch {
      // Ignore audio errors on restricted browsers
    }
  };

  if (webRevCache[key]) {
    playBuf(webRevCache[key]);
    return;
  }

  try {
    const idx = uri.indexOf(',');
    const bin = atob(idx >= 0 ? uri.slice(idx + 1) : uri);
    const arr = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
    ctx.decodeAudioData(
      arr.buffer,
      (decoded) => {
        webRevCache[key] = decoded;
        playBuf(decoded);
      },
      () => {}
    );
  } catch {
    // Ignore decode errors
  }
}

const GARAGE_AUDIO_HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body><script>
(function(){
  var actx = null;
  var cache = Object.create(null);
  function b64ToBuf(uri){
    var i = uri.indexOf(',');
    var bin = atob(i >= 0 ? uri.slice(i + 1) : uri);
    var arr = new Uint8Array(bin.length);
    for (var j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
    return arr.buffer;
  }
  function playBuf(buf, baseP, maxP, vol){
    if (!actx) return;
    try {
      var now = actx.currentTime;
      var src = actx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var flt = actx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 2500;
      var g = actx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.45, vol * 0.6), now + 0.08);
      g.gain.setValueAtTime(Math.min(0.45, vol * 0.6), now + 0.32);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      var startP = Math.max(0.78, Math.min(1.05, baseP * 0.94));
      var peakP = Math.min(1.52, Math.max(1.18, maxP * 0.72));
      src.playbackRate.setValueAtTime(startP, now);
      src.playbackRate.linearRampToValueAtTime(peakP, now + 0.24);
      src.playbackRate.linearRampToValueAtTime(startP * 0.98, now + 0.55);
      src.connect(flt);
      flt.connect(g);
      g.connect(actx.destination);
      src.start(now);
      src.stop(now + 0.56);
    } catch (e) {}
  }
  window.__REV__ = function(key, uri, baseP, maxP, vol){
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') actx.resume().catch(function(){});
    if (cache[key]) { playBuf(cache[key], baseP, maxP, vol); return; }
    try {
      actx.decodeAudioData(b64ToBuf(uri), function(decoded){
        cache[key] = decoded;
        playBuf(decoded, baseP, maxP, vol);
      }, function(){});
    } catch (e) {}
  };
})();
</script></body></html>`;

export type GarageTab = 'upgrades' | 'vehicles' | 'maps';

type UnlockTarget =
  | { kind: 'vehicle'; item: VehicleDefinition }
  | { kind: 'map'; item: MapDefinition };

interface GarageScreenProps {
  profile: SavedProfile;
  initialTab?: GarageTab;
  openedFromGame?: boolean;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectOrUnlockVehicle: (vehicleId: VehicleId) => void;
  onSelectOrUnlockMap: (mapId: MapId) => void;
  onLaunchWithMap: (mapId: MapId, testVehicleId?: VehicleId) => void;
  onStartTestDrive: (cfg: TestDriveConfig) => void;
  onSelectPlate: (plate: LicensePlateId) => void;
  onUnlockVipPlate: (plate: LicensePlateId, cost: number) => void;
  onOpenSettings: () => void;
  onDrive: () => void;
  onReturnHome: () => void;
}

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
 * Sequential Play Flow & Optional Upgrades Workshop:
 * Step 1 ('vehicles'): Maşın Seçimi (17 cars, Test Sürüşü, optional Təkmilləşdir)
 * Step 2 ('maps'): Xəritə Seçimi (9 maps, tapping any unlocked map or Test Sürüşü auto-starts race)
 * Workshop ('upgrades'): Mühərrik, Asqı, Təkər, Çən & Nömrə (opened from Step 1 or Pause/Game Over)
 */
export const GarageScreen: React.FC<GarageScreenProps> = ({
  profile,
  initialTab = 'vehicles',
  openedFromGame = false,
  onBuyUpgrade,
  onSelectOrUnlockVehicle,
  onSelectOrUnlockMap,
  onLaunchWithMap,
  onStartTestDrive,
  onSelectPlate,
  onUnlockVipPlate,
  onOpenSettings,
  onDrive,
  onReturnHome,
}) => {
  const insets = useSafeAreaInsets();
  const audioWebViewRef = useRef<WebView<object>>(null);
  const vehiclesScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const mapsScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const vehiclesScrollXRef = useRef(0);
  const mapsScrollXRef = useRef(0);
  const [activeTab, setActiveTab] = useState<GarageTab>(initialTab);
  const [pendingTestVehicleId, setPendingTestVehicleId] =
    useState<VehicleId | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<UnlockTarget | null>(null);
  const [plateModalOpen, setPlateModalOpen] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
    if (initialTab !== 'maps') {
      setPendingTestVehicleId(null);
    }
  }, [initialTab]);

  const scrollCarouselBy = (tab: 'vehicles' | 'maps', deltaPx: number) => {
    const ref = tab === 'vehicles' ? vehiclesScrollRef : mapsScrollRef;
    const xRef = tab === 'vehicles' ? vehiclesScrollXRef : mapsScrollXRef;
    const nextX = Math.max(0, xRef.current + deltaPx);
    xRef.current = nextX;
    ref.current?.scrollTo({ x: nextX, animated: true });
  };

  // Desktop / Web navigation: ArrowLeft/ArrowRight keyboard scroll, vertical wheel -> horizontal scroll, and mouse click-drag
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (activeTab !== 'vehicles' && activeTab !== 'maps') return;

    const tab = activeTab;
    const ref = tab === 'vehicles' ? vehiclesScrollRef : mapsScrollRef;
    const xRef = tab === 'vehicles' ? vehiclesScrollXRef : mapsScrollXRef;

    const onKeyDown = (e: KeyboardEvent) => {
      if (unlockTarget !== null || plateModalOpen) return;
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        scrollCarouselBy(tab, 508);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        scrollCarouselBy(tab, -508);
      }
    };

    const rawNode = (
      ref.current as unknown as { getScrollableNode?: () => HTMLElement | null } | null
    )?.getScrollableNode?.();

    let isDragging = false;
    let startPageX = 0;
    let startScrollLeft = 0;
    let didDrag = false;

    const onWheel = (e: WheelEvent) => {
      if (!rawNode) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta !== 0) {
        e.preventDefault();
        rawNode.scrollLeft += delta * 1.15;
        xRef.current = rawNode.scrollLeft;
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
        xRef.current = rawNode.scrollLeft;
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
  }, [activeTab, unlockTarget, plateModalOpen]);

  const playEngineRev = (vehicleId: VehicleId) => {
    if (!profile.settings.soundEnabled) return;
    const sp =
      VEHICLE_ENGINE_SOUND_MAP[vehicleId] ?? VEHICLE_ENGINE_SOUND_MAP.car_07;
    const uri = AUDIO_DATA[sp.engineKey];
    if (!uri) return;
    if (Platform.OS === 'web') {
      playWebGarageRev(sp.engineKey, uri, sp.basePitch, sp.maxPitch, sp.volume);
      return;
    }
    audioWebViewRef.current?.injectJavaScript(
      `window.__REV__&&window.__REV__(${JSON.stringify(sp.engineKey)},${JSON.stringify(uri)},${sp.basePitch},${sp.maxPitch},${sp.volume});true;`
    );
  };

  const selectedVehicle = getVehicleById(profile.selectedVehicleId);
  const step2Vehicle = pendingTestVehicleId
    ? getVehicleById(pendingTestVehicleId)
    : selectedVehicle;
  const selectedMap = getMapById(profile.selectedMapId);
  const currentUpgrades = profile.upgradesByVehicle[profile.selectedVehicleId];
  const selectedMapBest = profile.bestDistanceByMap[profile.selectedMapId] ?? 0;

  const padTop = Math.max(insets.top, 10);
  const padBottom = Math.max(insets.bottom, 14);
  const padSide = Math.max(insets.left, insets.right, 18);

  const handleCyclePlate = () => {
    setPlateModalOpen(true);
  };

  const handleProceedToMaps = () => {
    setPendingTestVehicleId(null);
    setActiveTab('maps');
  };

  const handleVehicleAction = (veh: VehicleDefinition) => {
    playEngineRev(veh.id);
    const unlocked = profile.unlockedVehicles.includes(veh.id);
    if (unlocked) {
      setPendingTestVehicleId(null);
      if (profile.selectedVehicleId === veh.id) {
        // Already selected -> advance directly to Step 2: Xəritə Seçimi
        setActiveTab('maps');
      } else {
        onSelectOrUnlockVehicle(veh.id);
      }
    } else {
      setUnlockTarget({ kind: 'vehicle', item: veh });
    }
  };

  const handleTestDriveVehicle = (veh: VehicleDefinition) => {
    playEngineRev(veh.id);
    setPendingTestVehicleId(veh.id);
    setActiveTab('maps');
  };

  const handleMapAction = (map: MapDefinition) => {
    const unlocked = profile.unlockedMaps.includes(map.id);
    if (unlocked) {
      // Step 2: Selecting any unlocked map auto-starts the race immediately
      onLaunchWithMap(map.id, pendingTestVehicleId ?? undefined);
    } else {
      setUnlockTarget({ kind: 'map', item: map });
    }
  };

  const handleTestDriveMap = (map: MapDefinition) => {
    onStartTestDrive({
      vehicleId: pendingTestVehicleId ?? undefined,
      mapId: map.id,
    });
  };

  const handleConfirmUnlock = () => {
    if (!unlockTarget) return;
    if (unlockTarget.kind === 'vehicle') {
      if (profile.totalCoins >= unlockTarget.item.unlockCost) {
        setPendingTestVehicleId(null);
        onSelectOrUnlockVehicle(unlockTarget.item.id);
        setUnlockTarget(null);
      }
    } else {
      if (profile.totalCoins >= unlockTarget.item.unlockCost) {
        onSelectOrUnlockMap(unlockTarget.item.id);
        setUnlockTarget(null);
      }
    }
  };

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
        {/* CONTEXTUAL SEQUENTIAL HEADER BAR */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {activeTab === 'vehicles' ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ana Menyu"
                  onPress={onReturnHome}
                  style={({ pressed }) => [
                    styles.homeButton,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <Text style={styles.homeButtonText}>← Ana Menyu</Text>
                </Pressable>
                <View style={styles.stepPill}>
                  <Text style={styles.stepNumText}>1/2</Text>
                  <Text style={styles.stepTitleText}>MAŞIN SEÇİMİ</Text>
                </View>
              </>
            ) : null}

            {activeTab === 'maps' ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Maşınlar"
                  onPress={() => setActiveTab('vehicles')}
                  style={({ pressed }) => [
                    styles.homeButton,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <Text style={styles.homeButtonText}>← Maşınlar</Text>
                </Pressable>
                <View style={styles.stepPill}>
                  <Text style={styles.stepNumText}>2/2</Text>
                  <Text style={styles.stepTitleText}>XƏRİTƏ SEÇİMİ</Text>
                </View>
                <View
                  style={[
                    styles.chosenCarBadge,
                    pendingTestVehicleId ? styles.chosenCarBadgeTest : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.chosenCarBadgeText,
                      pendingTestVehicleId
                        ? styles.chosenCarBadgeTextTest
                        : null,
                    ]}
                    numberOfLines={1}
                  >
                    {pendingTestVehicleId
                      ? `🧪 Test: ${step2Vehicle.name}`
                      : `🚗 ${step2Vehicle.name}`}
                  </Text>
                </View>
              </>
            ) : null}

            {activeTab === 'upgrades' ? (
              <>
                {openedFromGame ? (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ana Menyu"
                      onPress={onReturnHome}
                      style={({ pressed }) => [
                        styles.homeButton,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <Text style={styles.homeButtonText}>← Ana Menyu</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Maşın Seçimi"
                      onPress={() => setActiveTab('vehicles')}
                      style={({ pressed }) => [
                        styles.homeButton,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <Text style={styles.homeButtonText}>Maşınlar</Text>
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Maşın Seçiminə Qayıt"
                    onPress={() => setActiveTab('vehicles')}
                    style={({ pressed }) => [
                      styles.homeButton,
                      pressed && styles.pressedScale,
                    ]}
                  >
                    <Text style={styles.homeButtonText}>← Maşın Seçimi</Text>
                  </Pressable>
                )}
                <Text style={styles.headerTitle}>TƏKMİLLƏŞDİR</Text>
              </>
            ) : null}
          </View>

          <View style={styles.headerRight}>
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

            {activeTab === 'vehicles' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Təkmilləşdir"
                onPress={() => setActiveTab('upgrades')}
                style={({ pressed }) => [
                  styles.upgradeHeaderBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.upgradeHeaderBtnText}>⚙ Təkmilləşdir</Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ayarlar"
              onPress={onOpenSettings}
              style={({ pressed }) => [
                styles.settingsIconBtn,
                pressed && styles.pressedScale,
              ]}
            >
              <Text style={styles.settingsIconText}>⚙</Text>
            </Pressable>

            {activeTab === 'vehicles' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xəritə Seç"
                onPress={handleProceedToMaps}
                style={({ pressed }) => [
                  styles.driveButton,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.driveButtonText}>Xəritə Seç ▶</Text>
              </Pressable>
            ) : null}

            {activeTab === 'upgrades' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={openedFromGame ? 'SÜR!' : 'Xəritə Seç'}
                onPress={openedFromGame ? onDrive : handleProceedToMaps}
                style={({ pressed }) => [
                  styles.driveButton,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.driveButtonText}>
                  {openedFromGame ? 'SÜR! ▶' : 'Xəritə Seç ▶'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* BODY CONTENT */}
        {activeTab === 'upgrades' ? (
          <View style={styles.splitBody}>
            {/* Left Workshop Stage over vibrant garage floor */}
            <View style={styles.stageColumn}>
              <View style={styles.stageInfoCard}>
                <View style={styles.stageTitleRow}>
                  <Text style={styles.stageVehicleTitle}>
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

                <View style={styles.passiveChip}>
                  <Text style={styles.passiveChipText}>
                    ★ {selectedVehicle.passiveBonus.label}
                  </Text>
                </View>

                <Text style={styles.stageMapLine}>
                  {selectedMap.name} · Rekord: {selectedMapBest} m
                </Text>
              </View>

              <View style={styles.vehicleFloorBay}>
                <VehicleCompositePreview
                  vehicleId={profile.selectedVehicleId}
                  width={196}
                  showDriver
                  showShadow
                />
              </View>

              {/* Safe-area-protected Bottom-Left Plate Switcher */}
              <View style={styles.bottomLeftPlateAnchor}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Nömrəni dəyiş"
                  onPress={handleCyclePlate}
                  style={({ pressed }) => [
                    styles.plateChangeBtn,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <AzLicensePlateBadge plate={profile.selectedPlate} compact />
                  <Text style={styles.plateHintText}>Nömrəni dəyiş ↻</Text>
                </Pressable>
              </View>
            </View>

            {/* Right Upgrade Panel */}
            <View style={styles.panelColumn}>
              <ScrollView
                style={styles.bodyScroll}
                contentContainerStyle={styles.upgradesGrid}
                showsVerticalScrollIndicator={false}
              >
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
                            fadeDuration={0}
                            resizeMode="contain"
                            style={styles.upgradeIconImg}
                          />
                        </View>
                        <View style={styles.upgradeTitleGroup}>
                          <View style={styles.upgradeTitleLine}>
                            <Text style={styles.upgradeTitle}>{meta.label}</Text>
                            <Text style={styles.levelBadge}>
                              Sv. {level}/{MAX_UPGRADE_LEVEL}
                            </Text>
                          </View>
                          <Text style={styles.upgradeDesc} numberOfLines={1}>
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
                            !isMax && !canAfford && styles.buyButtonTextDisabled,
                          ]}
                        >
                          {isMax ? 'MAKSİMUM' : `Yüksəlt · ₼ ${cost}`}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        ) : null}

        {/* VEHICLES TAB: Horizontal Swipeable Carousel for all 17 Vehicles */}
        {activeTab === 'vehicles' ? (
          <View style={styles.carouselWrapper}>
            <View style={styles.carouselTrackBox}>
              <ScrollView
                ref={vehiclesScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                snapToInterval={254}
                snapToAlignment="start"
                scrollEventThrottle={16}
                onScroll={(e) => {
                  vehiclesScrollXRef.current = e.nativeEvent.contentOffset.x;
                }}
                contentContainerStyle={styles.carouselContent}
              >
                {VEHICLES.map((veh) => {
                  const unlocked = profile.unlockedVehicles.includes(veh.id);
                  const selected = profile.selectedVehicleId === veh.id;

                  return (
                    <Pressable
                      key={veh.id}
                      onPress={() => handleVehicleAction(veh)}
                      style={[
                        styles.carouselCard,
                        selected && styles.carouselCardSelected,
                      ]}
                    >
                      {/* Full Car Name (NO truncation) + Drivetrain Pill */}
                      <View style={styles.carouselTopRow}>
                        <Text style={styles.carouselTitle}>{veh.name}</Text>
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

                      {/* Passive Bonus Badge */}
                      <View style={styles.passiveChip}>
                        <Text style={styles.passiveChipText}>
                          ★ {veh.passiveBonus.label}
                        </Text>
                      </View>

                      {/* Vehicle Sprite Preview + ui_lock_badge if locked */}
                      <View style={styles.carouselVisualBox}>
                        <VehicleCompositePreview
                          vehicleId={veh.id}
                          width={162}
                          showDriver={false}
                          dimmed={!unlocked}
                        />
                        {!unlocked ? (
                          <Image
                            source={UI_ASSETS.lockBadge}
                            fadeDuration={0}
                            resizeMode="contain"
                            style={styles.lockOverlayIcon}
                          />
                        ) : null}
                      </View>

                      {/* Stat Bars */}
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

                      {/* Action CTA (with Free Test Drive on locked vehicles & Xəritə Seç ▶ on selected unlocked car) */}
                      {!unlocked ? (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <Pressable
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              handleVehicleAction(veh);
                            }}
                            style={({ pressed }) => [
                              styles.actionBtn,
                              styles.actionBtnUnlock,
                              { flex: 1 },
                              pressed && styles.pressedScale,
                            ]}
                          >
                            <Text style={styles.actionBtnText}>
                              Kilidi aç · ₼ {veh.unlockCost}
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Test Sürüşü"
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              handleTestDriveVehicle(veh);
                            }}
                            style={({ pressed }) => [
                              styles.actionBtn,
                              {
                                flex: 0.9,
                                backgroundColor: 'rgba(14, 116, 144, 0.88)',
                                borderColor: '#67E8F9',
                              },
                              pressed && styles.pressedScale,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: '#ECFEFF', fontSize: 10.5 },
                              ]}
                            >
                              Test Sürüşü
                            </Text>
                          </Pressable>
                        </View>
                      ) : selected ? (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Təkmilləşdir"
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              setActiveTab('upgrades');
                            }}
                            style={({ pressed }) => [
                              styles.actionBtn,
                              {
                                flex: 0.92,
                                backgroundColor: 'rgba(30, 58, 138, 0.86)',
                                borderColor: 'rgba(147, 197, 253, 0.72)',
                              },
                              pressed && styles.pressedScale,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: '#DBEAFE', fontSize: 10.5 },
                              ]}
                            >
                              ⚙ Təkmilləşdir
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Xəritə Seç"
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              handleProceedToMaps();
                            }}
                            style={({ pressed }) => [
                              styles.actionBtn,
                              styles.actionBtnProceed,
                              { flex: 1 },
                              pressed && styles.pressedScale,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: '#FFFFFF' },
                              ]}
                            >
                              Xəritə Seç ▶
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.actionBtn}>
                          <Text style={styles.actionBtnText}>Seç</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sola sürüşdür"
                onPress={() => scrollCarouselBy('vehicles', -508)}
                style={({ pressed }) => [
                  styles.carouselArrowBtn,
                  styles.carouselArrowLeft,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.carouselArrowText}>◀</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sağa sürüşdür"
                onPress={() => scrollCarouselBy('vehicles', 508)}
                style={({ pressed }) => [
                  styles.carouselArrowBtn,
                  styles.carouselArrowRight,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.carouselArrowText}>▶</Text>
              </Pressable>
            </View>

            {/* Bottom-Left Safe-Area Plate Button */}
            <View style={styles.carouselFooter}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Nömrəni dəyiş"
                onPress={handleCyclePlate}
                style={({ pressed }) => [
                  styles.plateChangeBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                <AzLicensePlateBadge plate={profile.selectedPlate} compact />
                <Text style={styles.plateHintText}>Nömrəni dəyiş ↻</Text>
              </Pressable>

              <Text style={styles.swipeHintText}>
                Maşını seçin, sonra Xəritə Seç ▶ · ← Sürüşdürün ({VEHICLES.length} maşın) →
              </Text>
            </View>
          </View>
        ) : null}

        {/* MAPS TAB: Horizontal Swipeable Carousel for all 9 Azerbaijan Maps */}
        {activeTab === 'maps' ? (
          <View style={styles.carouselWrapper}>
            <View style={styles.carouselTrackBox}>
              <ScrollView
                ref={mapsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                snapToInterval={254}
                snapToAlignment="start"
                scrollEventThrottle={16}
                onScroll={(e) => {
                  mapsScrollXRef.current = e.nativeEvent.contentOffset.x;
                }}
                contentContainerStyle={styles.carouselContent}
              >
                {MAPS.map((map) => {
                  const unlocked = profile.unlockedMaps.includes(map.id);
                  const selected = profile.selectedMapId === map.id;
                  const mapBest = profile.bestDistanceByMap[map.id] ?? 0;

                  return (
                    <Pressable
                      key={map.id}
                      onPress={() => handleMapAction(map)}
                      style={[
                        styles.carouselCard,
                        selected && styles.carouselCardSelected,
                      ]}
                    >
                      <View style={styles.carouselTopRow}>
                        <Text style={styles.carouselTitle}>{map.name}</Text>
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

                      {/* Painted Map Preview from MAPS_ART_DATA + ui_lock_badge if locked */}
                      <View style={styles.mapPreviewFrame}>
                        <Image
                          source={{ uri: MAPS_ART_DATA[map.id] }}
                          fadeDuration={0}
                          resizeMode="cover"
                          style={[
                            styles.mapPreviewImg,
                            !unlocked && styles.dimmedImg,
                          ]}
                        />
                        {!unlocked ? (
                          <Image
                            source={UI_ASSETS.lockBadge}
                            fadeDuration={0}
                            resizeMode="contain"
                            style={styles.lockOverlayIcon}
                          />
                        ) : null}
                      </View>

                      <Text style={styles.mapDescText} numberOfLines={2}>
                        {map.description}
                      </Text>

                      <View style={styles.mapRecordRow}>
                        <Image
                          source={UI_ASSETS.recordMedal}
                          fadeDuration={0}
                          resizeMode="contain"
                          style={styles.recordMedalIcon}
                        />
                        <Text style={styles.miniSpecHighlight}>
                          Rekord: {mapBest} m
                        </Text>
                      </View>

                      {!unlocked ? (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <Pressable
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              handleMapAction(map);
                            }}
                            style={({ pressed }) => [
                              styles.actionBtn,
                              styles.actionBtnUnlock,
                              { flex: 1 },
                              pressed && styles.pressedScale,
                            ]}
                          >
                            <Text style={styles.actionBtnText}>
                              Kilidi aç · ₼ {map.unlockCost}
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Test Sürüşü"
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              handleTestDriveMap(map);
                            }}
                            style={({ pressed }) => [
                              styles.actionBtn,
                              {
                                flex: 0.9,
                                backgroundColor: 'rgba(14, 116, 144, 0.88)',
                                borderColor: '#67E8F9',
                              },
                              pressed && styles.pressedScale,
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: '#ECFEFF', fontSize: 10.5 },
                              ]}
                            >
                              Test Sürüşü
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.actionBtn,
                            styles.actionBtnProceed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionBtnText,
                              { color: '#FFFFFF' },
                            ]}
                          >
                            {pendingTestVehicleId ? 'Test Sürüşünə Başla ▶' : 'SÜR ▶'}
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sola sürüşdür"
                onPress={() => scrollCarouselBy('maps', -508)}
                style={({ pressed }) => [
                  styles.carouselArrowBtn,
                  styles.carouselArrowLeft,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.carouselArrowText}>◀</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sağa sürüşdür"
                onPress={() => scrollCarouselBy('maps', 508)}
                style={({ pressed }) => [
                  styles.carouselArrowBtn,
                  styles.carouselArrowRight,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.carouselArrowText}>▶</Text>
              </Pressable>
            </View>

            <View style={styles.carouselFooter}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Nömrəni dəyiş"
                onPress={handleCyclePlate}
                style={({ pressed }) => [
                  styles.plateChangeBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                <AzLicensePlateBadge plate={profile.selectedPlate} compact />
                <Text style={styles.plateHintText}>Nömrəni dəyiş ↻</Text>
              </Pressable>

              <Text style={styles.swipeHintText}>
                Xəritəyə toxun — yarış dərhal başlayacaq! · ← Sürüşdürün ({MAPS.length} məkan) →
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Hidden 0x0 WebView for 0.55s CC0 Garage Engine Rev Preview (native only; web uses AudioContext directly) */}
      {Platform.OS !== 'web' ? (
        <View pointerEvents="none" style={styles.hiddenAudioHost}>
          <WebView<object>
            ref={audioWebViewRef}
            source={{ html: GARAGE_AUDIO_HTML }}
            originWhitelist={['*']}
            javaScriptEnabled
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
          />
        </View>
      ) : null}

      {/* REGIONAL, VIP QARA QIZIL & CUSTOM LICENSE PLATE MODAL */}
      <PlateEditorModal
        visible={plateModalOpen}
        currentPlate={profile.selectedPlate}
        blackGold={profile.blackGold}
        unlockedVipPlates={profile.unlockedVipPlates}
        onSavePlate={onSelectPlate}
        onUnlockVipPlate={onUnlockVipPlate}
        onClose={() => setPlateModalOpen(false)}
      />

      {/* COIN UNLOCK CONFIRMATION MODAL */}
      <Modal
        visible={unlockTarget !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setUnlockTarget(null)}
      >
        {unlockTarget ? (
          <View style={styles.modalBackdrop}>
            <View style={styles.unlockModalCard}>
              <Text style={styles.unlockModalTitle}>
                {unlockTarget.item.name}
              </Text>

              {unlockTarget.kind === 'vehicle' ? (
                <View style={styles.unlockVisualWrap}>
                  <VehicleCompositePreview
                    vehicleId={unlockTarget.item.id}
                    width={175}
                    showDriver={false}
                  />
                  <View style={styles.passiveChip}>
                    <Text style={styles.passiveChipText}>
                      ★ {unlockTarget.item.passiveBonus.label}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.unlockMapWrap}>
                  <Image
                    source={{ uri: MAPS_ART_DATA[unlockTarget.item.id] }}
                    fadeDuration={0}
                    resizeMode="cover"
                    style={styles.unlockMapImg}
                  />
                </View>
              )}

              <Text style={styles.unlockModalDesc}>
                {unlockTarget.item.description}
              </Text>

              <View style={styles.unlockPriceRow}>
                <Text style={styles.unlockPriceLabel}>Qiymət:</Text>
                <Text style={styles.unlockPriceVal}>
                  ₼ {unlockTarget.item.unlockCost}
                </Text>
                <Text style={styles.unlockBalanceVal}>
                  (Balans: ₼ {profile.totalCoins})
                </Text>
              </View>

              <View style={styles.unlockActionsRow}>
                <Pressable
                  onPress={() => setUnlockTarget(null)}
                  style={({ pressed }) => [
                    styles.unlockCancelBtn,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <Text style={styles.unlockCancelText}>Ləğv et</Text>
                </Pressable>

                <Pressable
                  disabled={profile.totalCoins < unlockTarget.item.unlockCost}
                  onPress={handleConfirmUnlock}
                  style={({ pressed }) => [
                    styles.unlockConfirmBtn,
                    profile.totalCoins < unlockTarget.item.unlockCost &&
                      styles.buyButtonDisabled,
                    pressed &&
                      profile.totalCoins >= unlockTarget.item.unlockCost &&
                      styles.pressedScale,
                  ]}
                >
                  <Text
                    style={[
                      styles.unlockConfirmText,
                      profile.totalCoins < unlockTarget.item.unlockCost &&
                        styles.buyButtonTextDisabled,
                    ]}
                  >
                    {profile.totalCoins >= unlockTarget.item.unlockCost
                      ? 'Al və Seç'
                      : 'Qəpik çatışmır'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#1E2538',
  },
  hiddenAudioHost: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    left: -10,
    top: -10,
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
    backgroundColor: 'rgba(13, 19, 32, 0.78)',
    borderColor: 'rgba(196, 214, 238, 0.34)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  homeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderColor: 'rgba(206, 224, 246, 0.34)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  homeButtonText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '800',
  },
  headerTitle: {
    color: '#F2CC60',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(30, 58, 138, 0.45)',
    borderColor: 'rgba(96, 165, 250, 0.48)',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  stepNumText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  stepTitleText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  chosenCarBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderColor: 'rgba(206, 224, 246, 0.3)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: 175,
  },
  chosenCarBadgeTest: {
    backgroundColor: 'rgba(14, 116, 144, 0.45)',
    borderColor: 'rgba(103, 232, 249, 0.65)',
  },
  chosenCarBadgeText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
  },
  chosenCarBadgeTextTest: {
    color: '#CFFAFE',
  },
  upgradeHeaderBtn: {
    backgroundColor: 'rgba(30, 58, 138, 0.85)',
    borderColor: 'rgba(147, 197, 253, 0.72)',
    borderWidth: 1.1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  upgradeHeaderBtnText: {
    color: '#DBEAFE',
    fontSize: 11.5,
    fontWeight: '900',
  },
  actionBtnProceed: {
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 9,
    padding: 3,
    gap: 3,
  },
  tabButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  tabButtonActive: {
    backgroundColor: '#2563EB',
  },
  tabButtonText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '800',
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
  driveButton: {
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
    borderWidth: 1.2,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  driveButtonText: {
    color: '#FFFFFF',
    fontSize: 12.5,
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
    flex: 0.4,
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  stageInfoCard: {
    backgroundColor: 'rgba(13, 19, 32, 0.74)',
    borderColor: 'rgba(196, 214, 238, 0.32)',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  stageVehicleTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  stageMapLine: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '700',
  },
  passiveChip: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(247, 183, 49, 0.2)',
    borderColor: 'rgba(247, 183, 49, 0.55)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  passiveChipText: {
    color: '#FEF08A',
    fontSize: 11,
    fontWeight: '900',
  },
  vehicleFloorBay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  bottomLeftPlateAnchor: {
    alignItems: 'flex-start',
    paddingBottom: 2,
  },
  plateChangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(13, 19, 32, 0.8)',
    borderColor: 'rgba(206, 224, 246, 0.36)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  plateHintText: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontWeight: '800',
  },
  panelColumn: {
    flex: 0.6,
    backgroundColor: 'rgba(13, 19, 32, 0.76)',
    borderColor: 'rgba(196, 214, 238, 0.3)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bodyScroll: {
    flex: 1,
  },
  upgradesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  upgradeCard: {
    width: '48.7%',
    backgroundColor: 'rgba(255, 255, 255, 0.065)',
    borderColor: 'rgba(182, 204, 232, 0.28)',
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
    backgroundColor: 'rgba(10, 16, 28, 0.68)',
    borderColor: 'rgba(182, 204, 232, 0.26)',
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
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  upgradeDesc: {
    color: '#CBD5E1',
    fontSize: 9.5,
    fontWeight: '600',
  },
  levelBadge: {
    color: '#7DD3FC',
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
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  pipFilled: {
    backgroundColor: '#4ADE80',
  },
  pipMax: {
    backgroundColor: '#FACC15',
  },
  buyButton: {
    backgroundColor: '#2563EB',
    borderRadius: 7,
    paddingVertical: 6,
    alignItems: 'center',
  },
  buyButtonMax: {
    backgroundColor: 'rgba(247, 183, 49, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(247, 183, 49, 0.55)',
  },
  buyButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  buyButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  buyButtonTextMax: {
    color: '#FFE07D',
  },
  buyButtonTextDisabled: {
    color: '#94A3B8',
  },
  // Horizontal Swipeable Carousels (17 Vehicles & 9 Maps)
  carouselWrapper: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  carouselTrackBox: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  carouselArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 40,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(12, 18, 32, 0.88)',
    borderColor: 'rgba(242, 204, 96, 0.65)',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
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
  carouselContent: {
    gap: 10,
    paddingVertical: 2,
    paddingHorizontal: 36,
    alignItems: 'stretch',
  },
  carouselCard: {
    width: 244,
    backgroundColor: 'rgba(13, 19, 32, 0.8)',
    borderColor: 'rgba(196, 214, 238, 0.34)',
    borderWidth: 1.3,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
    justifyContent: 'space-between',
    gap: 5,
  },
  carouselCardSelected: {
    borderColor: '#4ADE80',
    borderWidth: 2,
    backgroundColor: 'rgba(16, 42, 32, 0.84)',
  },
  carouselTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },
  carouselTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
    flex: 1,
    flexWrap: 'wrap',
  },
  carouselVisualBox: {
    flex: 1,
    minHeight: 74,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  lockOverlayIcon: {
    position: 'absolute',
    width: 44,
    height: 44,
  },
  mapPreviewFrame: {
    height: 92,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mapPreviewImg: {
    width: '100%',
    height: '100%',
  },
  dimmedImg: {
    opacity: 0.45,
  },
  mapDescText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 15.5,
  },
  mapRecordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recordMedalIcon: {
    width: 16,
    height: 16,
  },
  miniSpecHighlight: {
    color: '#FFE07D',
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  pillTag: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pillTagText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  statBarsContainer: {
    gap: 4,
  },
  statBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statBarLabel: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
    width: 50,
  },
  statBarTrack: {
    flex: 1,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  statBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  actionBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: 'center',
  },
  actionBtnSelected: {
    backgroundColor: 'rgba(34, 197, 94, 0.24)',
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  actionBtnUnlock: {
    backgroundColor: '#D97706',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  actionBtnTextSelected: {
    color: '#86EFAC',
  },
  carouselFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  swipeHintText: {
    color: '#F1F5F9',
    fontSize: 11,
    fontWeight: '800',
    backgroundColor: 'rgba(13, 19, 32, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  // Unlock Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 10, 20, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  unlockModalCard: {
    width: 370,
    maxWidth: '94%',
    backgroundColor: '#131B2E',
    borderColor: 'rgba(247, 183, 49, 0.55)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 10,
  },
  unlockModalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },
  unlockVisualWrap: {
    alignItems: 'center',
    gap: 8,
  },
  unlockMapWrap: {
    width: '100%',
    height: 110,
    borderRadius: 10,
    overflow: 'hidden',
  },
  unlockMapImg: {
    width: '100%',
    height: '100%',
  },
  unlockModalDesc: {
    color: '#CBD5E1',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  unlockPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unlockPriceLabel: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  unlockPriceVal: {
    color: '#FFE07D',
    fontSize: 16,
    fontWeight: '900',
  },
  unlockBalanceVal: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  unlockActionsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  unlockCancelBtn: {
    flex: 0.42,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(182, 204, 232, 0.32)',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  unlockCancelText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '800',
  },
  unlockConfirmBtn: {
    flex: 0.58,
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  unlockConfirmText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
});
