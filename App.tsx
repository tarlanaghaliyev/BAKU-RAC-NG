import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Asset } from 'expo-asset';
import * as Haptics from 'expo-haptics';
import { NavigationBar } from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DailyBonusModal } from './src/components/DailyBonusModal';
import { DailyTasksModal } from './src/components/DailyTasksModal';
import { SettingsModal } from './src/components/SettingsModal';
import { StatsModal, getCrashZoneLabel } from './src/components/StatsModal';
import { PRELOAD_BOOT_ASSETS, UI_ASSETS } from './src/data/assets';
import { getMapById } from './src/data/maps';
import {
  TOUR_MILESTONE_CHESTS,
  computeEarnedTourStars,
  getTotalTourStars,
  getTourStageById,
} from './src/data/tour';
import {
  MAX_UPGRADE_LEVEL,
  getDefaultQarpizVehicleId,
  getUpgradeCost,
  getVehicleById,
} from './src/data/vehicles';
import { EventsScreen } from './src/screens/EventsScreen';
import { GameScreen } from './src/screens/GameScreen';
import { GarageScreen, type GarageTab } from './src/screens/GarageScreen';
import { MainMenuScreen } from './src/screens/MainMenuScreen';
import type {
  AppSettings,
  CargoType,
  GameOverReason,
  GhostSample,
  LicensePlateId,
  MapId,
  MissionId,
  SavedProfile,
  TestDriveConfig,
  TourStageId,
  UpgradeKey,
  VehicleId,
} from './src/types/game';
import {
  createDefaultProfile,
  getDailyLoginStatus,
  getTodayDateKey,
  loadSavedProfile,
  resetSavedProfile,
  saveProfile,
} from './src/utils/storage';

type AppScreen = 'menu' | 'events' | 'garage' | 'game';

export default function App() {
  const [assetsReady, setAssetsReady] = useState(false);
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [garageTab, setGarageTab] = useState<GarageTab>('vehicles');
  const [garageOpenedFromGame, setGarageOpenedFromGame] = useState(false);
  const [testDrive, setTestDrive] = useState<TestDriveConfig | null>(null);
  const [activeMissionId, setActiveMissionId] = useState<MissionId | null>(null);
  const [activeMissionVehicleId, setActiveMissionVehicleId] =
    useState<VehicleId | null>(null);
  const [activeCargoType, setActiveCargoType] =
    useState<CargoType>('watermelon');
  const [activeTourStageId, setActiveTourStageId] =
    useState<TourStageId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [dailyTasksOpen, setDailyTasksOpen] = useState(false);
  const [dailyBonusOpen, setDailyBonusOpen] = useState(false);
  const [isNarrowPortraitWeb, setIsNarrowPortraitWeb] = useState(false);
  const [profile, setProfile] = useState<SavedProfile>(() =>
    createDefaultProfile()
  );
  const profileRef = useRef<SavedProfile>(profile);

  useEffect(() => {
    let mounted = true;

    if (Platform.OS !== 'web') {
      ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.LANDSCAPE
      ).catch(() => {});
    }

    if (Platform.OS === 'android') {
      try {
        NavigationBar.setHidden(true);
      } catch {
        // Ignore on unsupported environments
      }
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const checkPortrait = () => {
        setIsNarrowPortraitWeb(
          window.innerHeight > window.innerWidth && window.innerWidth < 700
        );
      };
      const preventContextMenu = (e: Event) => {
        e.preventDefault();
      };
      checkPortrait();
      window.addEventListener('resize', checkPortrait);
      window.addEventListener('orientationchange', checkPortrait);
      window.addEventListener('contextmenu', preventContextMenu);

      if (typeof document !== 'undefined') {
        // Lock mobile viewport zoom cleanly
        let vp = document.querySelector('meta[name="viewport"]');
        if (!vp) {
          vp = document.createElement('meta');
          vp.setAttribute('name', 'viewport');
          document.head?.appendChild(vp);
        }
        vp.setAttribute(
          'content',
          'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
        );

        // Inject global touch/selection/image-drag guard once
        if (!document.getElementById('yoxus-web-touch-guard')) {
          const styleEl = document.createElement('style');
          styleEl.id = 'yoxus-web-touch-guard';
          styleEl.textContent =
            'html, body, #root, img, canvas { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none; } img { pointer-events: none; -webkit-user-drag: none; }';
          document.head?.appendChild(styleEl);
        }

        if (document.body) {
          const s = document.body.style as unknown as Record<string, string>;
          s.userSelect = 'none';
          s.webkitUserSelect = 'none';
          s.webkitTouchCallout = 'none';
          s.touchAction = 'none';
          s.overflow = 'hidden';
        }
      }

      Promise.all([
        Asset.loadAsync(PRELOAD_BOOT_ASSETS).catch(() => {}),
        loadSavedProfile(),
      ]).then(([, loaded]) => {
        if (!mounted) return;
        profileRef.current = loaded;
        setProfile(loaded);
        setAssetsReady(true);
      });
      return () => {
        mounted = false;
        window.removeEventListener('resize', checkPortrait);
        window.removeEventListener('orientationchange', checkPortrait);
        window.removeEventListener('contextmenu', preventContextMenu);
      };
    }

    // Preload key UI/splash assets & load saved profile in parallel for zero startup flash
    Promise.all([
      Asset.loadAsync(PRELOAD_BOOT_ASSETS).catch(() => {}),
      loadSavedProfile(),
    ]).then(([, loaded]) => {
      if (!mounted) return;
      profileRef.current = loaded;
      setProfile(loaded);
      setAssetsReady(true);
    });

    return () => {
      mounted = false;
    };
  }, []);

  const persistProfile = useCallback((nextProfile: SavedProfile) => {
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    void saveProfile(nextProfile);
  }, []);

  const fireSelectionHaptic = useCallback(() => {
    if (profileRef.current.settings.hapticsEnabled) {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const fireSuccessHaptic = useCallback(() => {
    if (profileRef.current.settings.hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    }
  }, []);

  const handleToggleSound = useCallback(() => {
    const cur = profileRef.current;
    persistProfile({
      ...cur,
      settings: {
        ...cur.settings,
        soundEnabled: !cur.settings.soundEnabled,
      },
    });
    fireSelectionHaptic();
  }, [fireSelectionHaptic, persistProfile]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const cur = profileRef.current;
      persistProfile({
        ...cur,
        settings: {
          ...cur.settings,
          ...patch,
        },
      });
    },
    [persistProfile]
  );

  const handleResetProgress = useCallback(() => {
    resetSavedProfile().then((fresh) => {
      profileRef.current = fresh;
      setProfile(fresh);
      setScreen('menu');
    });
  }, []);

  const handleSelectPlate = useCallback(
    (plate: LicensePlateId) => {
      const cur = profileRef.current;
      if (cur.selectedPlate === plate) return;
      persistProfile({ ...cur, selectedPlate: plate });
      fireSelectionHaptic();
    },
    [fireSelectionHaptic, persistProfile]
  );

  const handleBuyUpgrade = useCallback(
    (key: UpgradeKey) => {
      const cur = profileRef.current;
      const vehId = cur.selectedVehicleId;
      const curUpgrades = cur.upgradesByVehicle[vehId];
      const currentLv = curUpgrades[key];
      if (currentLv >= MAX_UPGRADE_LEVEL) return;

      const cost = getUpgradeCost(key, currentLv);
      if (cur.totalCoins < cost) return;

      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins - cost,
        upgradesByVehicle: {
          ...cur.upgradesByVehicle,
          [vehId]: {
            ...curUpgrades,
            [key]: currentLv + 1,
          },
        },
      });
      fireSuccessHaptic();
    },
    [fireSuccessHaptic, persistProfile]
  );

  const handleSelectOrUnlockVehicle = useCallback(
    (vehicleId: VehicleId) => {
      const cur = profileRef.current;
      const veh = getVehicleById(vehicleId);
      const unlocked = cur.unlockedVehicles.includes(vehicleId);

      if (unlocked) {
        if (cur.selectedVehicleId === vehicleId) return;
        persistProfile({ ...cur, selectedVehicleId: vehicleId });
        fireSelectionHaptic();
        return;
      }

      if (cur.totalCoins < veh.unlockCost) return;

      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins - veh.unlockCost,
        unlockedVehicles: [...cur.unlockedVehicles, vehicleId],
        selectedVehicleId: vehicleId,
      });
      fireSuccessHaptic();
    },
    [fireSelectionHaptic, fireSuccessHaptic, persistProfile]
  );

  const handleSelectOrUnlockMap = useCallback(
    (mapId: MapId) => {
      const cur = profileRef.current;
      const map = getMapById(mapId);
      const unlocked = cur.unlockedMaps.includes(mapId);

      if (unlocked) {
        if (cur.selectedMapId === mapId) return;
        persistProfile({ ...cur, selectedMapId: mapId });
        fireSelectionHaptic();
        return;
      }

      if (cur.totalCoins < map.unlockCost) return;

      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins - map.unlockCost,
        unlockedMaps: [...cur.unlockedMaps, mapId],
        selectedMapId: mapId,
      });
      fireSuccessHaptic();
    },
    [fireSelectionHaptic, fireSuccessHaptic, persistProfile]
  );

  const handleRecordDailyProgress = useCallback(
    (kind: 'flips' | 'radars', delta: number) => {
      if (delta <= 0) return;
      const cur = profileRef.current;
      const updatedTasks = cur.dailyTasks.tasks.map((t) =>
        t.kind === kind
          ? { ...t, progress: Math.min(t.target, t.progress + delta) }
          : t
      );
      persistProfile({
        ...cur,
        dailyTasks: {
          ...cur.dailyTasks,
          tasks: updatedTasks,
        },
      });
    },
    [persistProfile]
  );

  const handleClaimDailyTask = useCallback(
    (taskId: string) => {
      const cur = profileRef.current;
      const target = cur.dailyTasks.tasks.find((t) => t.id === taskId);
      if (!target || target.claimed || target.progress < target.target) return;

      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins + target.rewardCoins,
        dailyTasks: {
          ...cur.dailyTasks,
          tasks: cur.dailyTasks.tasks.map((t) =>
            t.id === taskId ? { ...t, claimed: true } : t
          ),
        },
      });
      fireSuccessHaptic();
    },
    [fireSuccessHaptic, persistProfile]
  );

  const handleClaimDailyChest = useCallback(() => {
    const cur = profileRef.current;
    const allDone = cur.dailyTasks.tasks.every((t) => t.progress >= t.target);
    if (!allDone || cur.dailyTasks.chestClaimed) return;

    persistProfile({
      ...cur,
      totalCoins: cur.totalCoins + 1000,
      blackGold: cur.blackGold + 5,
      dailyTasks: {
        ...cur.dailyTasks,
        chestClaimed: true,
      },
    });
    fireSuccessHaptic();
  }, [fireSuccessHaptic, persistProfile]);

  const handleSpendBlackGold = useCallback(
    (amount: number): boolean => {
      const cur = profileRef.current;
      if (amount <= 0 || cur.blackGold < amount) return false;
      persistProfile({
        ...cur,
        blackGold: cur.blackGold - amount,
      });
      fireSuccessHaptic();
      return true;
    },
    [fireSuccessHaptic, persistProfile]
  );

  const handleUnlockVipPlate = useCallback(
    (plate: LicensePlateId, cost: number) => {
      const cur = profileRef.current;
      const upper = plate.toUpperCase();
      if (cur.unlockedVipPlates.includes(upper)) {
        persistProfile({ ...cur, selectedPlate: upper });
        fireSelectionHaptic();
        return;
      }
      if (cur.blackGold < cost) return;
      persistProfile({
        ...cur,
        blackGold: cur.blackGold - cost,
        unlockedVipPlates: [...cur.unlockedVipPlates, upper],
        selectedPlate: upper,
      });
      fireSuccessHaptic();
    },
    [fireSelectionHaptic, fireSuccessHaptic, persistProfile]
  );

  const handleCommitRun = useCallback(
    (
      finalDistance: number,
      finalRunCoins: number,
      finalRunBlackGold: number = 0,
      isTestDriveRun: boolean = false,
      completedMissionId?: MissionId,
      deliveredMelons: number = 0,
      runMeta?: {
        ghostSamples?: GhostSample[];
        smoothLandings?: number;
        crashReason?: GameOverReason;
      }
    ): { nextProfile: SavedProfile; isNewRecord: boolean } => {
      const cur = profileRef.current;
      const effectiveMapId = isTestDriveRun && testDrive?.mapId ? testDrive.mapId : cur.selectedMapId;
      const prevBest = cur.bestDistanceByMap[effectiveMapId] ?? 0;
      const isNewRecord =
        !isTestDriveRun &&
        !activeMissionId &&
        finalDistance > prevBest &&
        finalDistance > 0;
      const awardedCoins = isTestDriveRun
        ? Math.round(Math.max(0, finalRunCoins) * 0.5)
        : Math.max(0, finalRunCoins);

      const updatedTasks = cur.dailyTasks.tasks.map((t) =>
        t.kind === 'distance'
          ? {
              ...t,
              progress: Math.min(
                t.target,
                t.progress + Math.max(0, Math.floor(finalDistance))
              ),
            }
          : t
      );

      const nextCompletedMissions =
        completedMissionId && !cur.completedMissions.includes(completedMissionId)
          ? [...cur.completedMissions, completedMissionId]
          : cur.completedMissions;

      const todayKey = getTodayDateKey();
      const nextDailyMissionDate = completedMissionId
        ? todayKey
        : cur.dailyMissionRewardDate === todayKey
          ? todayKey
          : null;
      const prevDailyMissionCount =
        cur.dailyMissionRewardDate === todayKey
          ? Math.max(0, cur.dailyMissionCompletions || 0)
          : 0;
      const nextDailyMissionCount = completedMissionId
        ? prevDailyMissionCount + 1
        : prevDailyMissionCount;

      const cleanMelons = Math.max(0, Math.floor(deliveredMelons || 0));
      const nextWatermelonTotal =
        cur.watermelonTotalDelivered + cleanMelons;
      const nextWatermelonBest = Math.max(
        cur.watermelonBestDelivered,
        cleanMelons
      );
      const nextWeddingVictories =
        completedMissionId === 'mission_wedding'
          ? cur.weddingVictories + 1
          : cur.weddingVictories;

      const nextGhostReplaysByMap =
        isNewRecord &&
        runMeta?.ghostSamples &&
        runMeta.ghostSamples.length >= 2
          ? {
              ...cur.ghostReplaysByMap,
              [effectiveMapId]: runMeta.ghostSamples.slice(0, 900),
            }
          : cur.ghostReplaysByMap;

      const prevStats = cur.stats ?? {
        totalDistanceMeters: 0,
        totalSmoothLandings: 0,
        crashZoneCounts: {},
      };
      const nextCrashZoneCounts = { ...prevStats.crashZoneCounts };
      if (runMeta?.crashReason === 'CRASH') {
        const zone = getCrashZoneLabel(Math.max(0, Math.floor(finalDistance)));
        nextCrashZoneCounts[zone] = (nextCrashZoneCounts[zone] ?? 0) + 1;
      }
      const nextStats = {
        totalDistanceMeters:
          prevStats.totalDistanceMeters + Math.max(0, Math.floor(finalDistance)),
        totalSmoothLandings:
          prevStats.totalSmoothLandings +
          Math.max(0, Math.floor(runMeta?.smoothLandings ?? 0)),
        crashZoneCounts: nextCrashZoneCounts,
      };

      const nextTourStarsByStage = { ...(cur.tourStarsByStage ?? {}) };
      if (activeTourStageId) {
        const stage = getTourStageById(activeTourStageId);
        if (stage) {
          const earned = computeEarnedTourStars(stage, finalDistance);
          const prevSt = nextTourStarsByStage[stage.id] ?? 0;
          if (earned > prevSt) {
            nextTourStarsByStage[stage.id] = earned;
          }
        }
      }

      const nextProfile: SavedProfile = {
        ...cur,
        totalCoins: cur.totalCoins + awardedCoins,
        blackGold: cur.blackGold + Math.max(0, finalRunBlackGold),
        completedMissions: nextCompletedMissions,
        dailyMissionRewardDate: nextDailyMissionDate,
        dailyMissionCompletions: nextDailyMissionCount,
        watermelonTotalDelivered: nextWatermelonTotal,
        watermelonBestDelivered: nextWatermelonBest,
        weddingVictories: nextWeddingVictories,
        ghostReplaysByMap: nextGhostReplaysByMap,
        stats: nextStats,
        tourStarsByStage: nextTourStarsByStage,
        dailyTasks: {
          ...cur.dailyTasks,
          tasks: updatedTasks,
        },
        bestDistanceByMap:
          isTestDriveRun || activeMissionId
            ? cur.bestDistanceByMap
            : {
                ...cur.bestDistanceByMap,
                [effectiveMapId]: Math.max(prevBest, finalDistance),
              },
      };

      persistProfile(nextProfile);
      return { nextProfile, isNewRecord };
    },
    [activeMissionId, activeTourStageId, persistProfile, testDrive]
  );

  const handleCompleteTutorial = useCallback(() => {
    const cur = profileRef.current;
    if (cur.tutorialCompleted) return;
    persistProfile({ ...cur, tutorialCompleted: true });
  }, [persistProfile]);

  const handleReplayTutorial = useCallback(() => {
    const cur = profileRef.current;
    persistProfile({ ...cur, tutorialCompleted: false });
  }, [persistProfile]);

  const handleLaunchGame = useCallback(() => {
    if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setTestDrive(null);
    setActiveMissionId(null);
    setActiveMissionVehicleId(null);
    setActiveTourStageId(null);
    setScreen('game');
  }, []);

  const handleLaunchWithMap = useCallback(
    (mapId: MapId, testVehicleId?: VehicleId) => {
      const cur = profileRef.current;
      if (cur.unlockedMaps.includes(mapId) && cur.selectedMapId !== mapId) {
        persistProfile({ ...cur, selectedMapId: mapId });
      }
      if (cur.settings.hapticsEnabled && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      setActiveMissionId(null);
      setActiveMissionVehicleId(null);
      setActiveTourStageId(null);
      setTestDrive(testVehicleId ? { vehicleId: testVehicleId, mapId } : null);
      setScreen('game');
    },
    [persistProfile]
  );

  const handleStartTestDrive = useCallback((cfg: TestDriveConfig) => {
    if (profileRef.current.settings.hapticsEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setActiveMissionId(null);
    setActiveMissionVehicleId(null);
    setActiveTourStageId(null);
    setTestDrive(cfg);
    setScreen('game');
  }, []);

  const handleStartMission = useCallback(
    (
      missionId: MissionId,
      overrideVehicleId?: VehicleId,
      isTestDrive?: boolean,
      cargoType: CargoType = 'watermelon'
    ) => {
      const cur = profileRef.current;
      if (cur.settings.hapticsEnabled && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      setActiveTourStageId(null);
      if (missionId === 'mission_watermelon') {
        const cargoVehId = getDefaultQarpizVehicleId(
          overrideVehicleId ?? cur.selectedVehicleId,
          cur.unlockedVehicles
        );
        const locked =
          Boolean(isTestDrive) || !cur.unlockedVehicles.includes(cargoVehId);
        setActiveMissionVehicleId(cargoVehId);
        setActiveCargoType(cargoType);
        setTestDrive(
          locked ? { vehicleId: cargoVehId, mapId: cur.selectedMapId } : null
        );
      } else {
        setActiveMissionVehicleId(null);
        setTestDrive(null);
      }
      setActiveMissionId(missionId);
      setScreen('game');
    },
    []
  );

  const handleStartTourStage = useCallback((stageId: TourStageId) => {
    const cur = profileRef.current;
    const stage = getTourStageById(stageId);
    if (!stage) return;
    const totalStars = getTotalTourStars(cur.tourStarsByStage);
    if (totalStars < stage.unlockStars) return;
    if (cur.settings.hapticsEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setTestDrive(null);
    setActiveMissionId(null);
    setActiveMissionVehicleId(null);
    setActiveTourStageId(stageId);
    setScreen('game');
  }, []);

  const handleClaimTourChest = useCallback(
    (starsRequired: number) => {
      const cur = profileRef.current;
      const chest = TOUR_MILESTONE_CHESTS.find(
        (c) => c.starsRequired === starsRequired
      );
      if (!chest) return;
      const totalStars = getTotalTourStars(cur.tourStarsByStage);
      if (totalStars < chest.starsRequired) return;
      if ((cur.claimedTourChests ?? []).includes(chest.starsRequired)) return;
      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins + chest.coins,
        blackGold: cur.blackGold + chest.blackGold,
        claimedTourChests: [
          ...(cur.claimedTourChests ?? []),
          chest.starsRequired,
        ],
      });
      fireSuccessHaptic();
    },
    [fireSuccessHaptic, persistProfile]
  );

  const handleOpenGarage = useCallback(
    (tab: GarageTab = 'vehicles', fromGame: boolean = false) => {
      fireSelectionHaptic();
      setTestDrive(null);
      setActiveMissionId(null);
      setActiveMissionVehicleId(null);
      setActiveTourStageId(null);
      setGarageOpenedFromGame(fromGame);
      setGarageTab(tab);
      setScreen('garage');
    },
    [fireSelectionHaptic]
  );

  const handleOpenEvents = useCallback(() => {
    fireSelectionHaptic();
    setTestDrive(null);
    setActiveMissionId(null);
    setActiveMissionVehicleId(null);
    setActiveTourStageId(null);
    setScreen('events');
  }, [fireSelectionHaptic]);

  const handleClaimDailyBonus = useCallback(() => {
    const cur = profileRef.current;
    const status = getDailyLoginStatus(cur);
    if (!status.canClaim) return;

    const bonusBlackGold = status.activeDay === 7 ? 10 : 0;
    persistProfile({
      ...cur,
      totalCoins: cur.totalCoins + status.rewardCoins,
      blackGold: cur.blackGold + bonusBlackGold,
      lastDailyClaimDate: getTodayDateKey(),
      dailyStreak: status.activeDay,
    });
    fireSuccessHaptic();
  }, [fireSuccessHaptic, persistProfile]);

  const handleReturnHome = useCallback(() => {
    fireSelectionHaptic();
    setTestDrive(null);
    setActiveMissionId(null);
    setActiveMissionVehicleId(null);
    setActiveTourStageId(null);
    setScreen('menu');
  }, [fireSelectionHaptic]);

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={[]} style={styles.root}>
        <StatusBar hidden style="light" />
        <NavigationBar hidden />

        {!assetsReady ? (
          <View style={styles.splashHolder}>
            <Image
              source={UI_ASSETS.splash}
              fadeDuration={0}
              resizeMode="cover"
              style={styles.splashImage}
            />
          </View>
        ) : (
          <>
            {screen === 'menu' ? (
              <MainMenuScreen
                profile={profile}
                onPlay={() => handleOpenGarage('vehicles', false)}
                onQuickPlay={handleLaunchGame}
                onOpenEvents={handleOpenEvents}
                onOpenDailyTasks={() => setDailyTasksOpen(true)}
                onOpenDailyBonus={() => setDailyBonusOpen(true)}
                onToggleSound={handleToggleSound}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            ) : null}

            {screen === 'events' ? (
              <EventsScreen
                profile={profile}
                onStartFreeDrive={() => handleOpenGarage('vehicles', false)}
                onStartMission={handleStartMission}
                onStartTourStage={handleStartTourStage}
                onClaimTourChest={handleClaimTourChest}
                onChangeVehicle={() => handleOpenGarage('vehicles', false)}
                onOpenSettings={() => setSettingsOpen(true)}
                onReturnHome={handleReturnHome}
              />
            ) : null}

            {screen === 'garage' ? (
              <GarageScreen
                profile={profile}
                initialTab={garageTab}
                openedFromGame={garageOpenedFromGame}
                onBuyUpgrade={handleBuyUpgrade}
                onSelectOrUnlockVehicle={handleSelectOrUnlockVehicle}
                onSelectOrUnlockMap={handleSelectOrUnlockMap}
                onLaunchWithMap={handleLaunchWithMap}
                onStartTestDrive={handleStartTestDrive}
                onSelectPlate={handleSelectPlate}
                onUnlockVipPlate={handleUnlockVipPlate}
                onOpenSettings={() => setSettingsOpen(true)}
                onDrive={handleLaunchGame}
                onReturnHome={handleReturnHome}
              />
            ) : null}

            {screen === 'game' ? (
              <GameScreen
                profile={profile}
                testDrive={testDrive}
                activeMissionId={activeMissionId}
                activeCargoType={activeCargoType}
                activeTourStageId={activeTourStageId}
                missionVehicleId={activeMissionVehicleId}
                onCommitRun={handleCommitRun}
                onSpendBlackGold={handleSpendBlackGold}
                onRecordDailyProgress={handleRecordDailyProgress}
                onCompleteTutorial={handleCompleteTutorial}
                onOpenGarage={() => handleOpenGarage('upgrades', true)}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenStats={() => setStatsOpen(true)}
                onReturnHome={handleReturnHome}
                onToggleSound={handleToggleSound}
              />
            ) : null}

            <SettingsModal
              visible={settingsOpen}
              settings={profile.settings}
              onUpdateSettings={handleUpdateSettings}
              onOpenStats={() => setStatsOpen(true)}
              onReplayTutorial={handleReplayTutorial}
              onResetProgress={handleResetProgress}
              onClose={() => setSettingsOpen(false)}
            />

            <StatsModal
              visible={statsOpen}
              profile={profile}
              onClose={() => setStatsOpen(false)}
            />

            <DailyTasksModal
              visible={dailyTasksOpen}
              dailyTasks={profile.dailyTasks}
              onClaimTask={handleClaimDailyTask}
              onClaimChest={handleClaimDailyChest}
              onClose={() => setDailyTasksOpen(false)}
            />

            <DailyBonusModal
              visible={dailyBonusOpen}
              profile={profile}
              onClaim={handleClaimDailyBonus}
              onClose={() => setDailyBonusOpen(false)}
            />
          </>
        )}

        {isNarrowPortraitWeb ? (
          <View style={styles.rotateOverlay}>
            <View style={styles.rotateCard}>
              <Text style={styles.rotateTitle}>Telefonu yan çevirin 📱↻</Text>
              <Text style={styles.rotateSubtitle}>
                Yoxuş: Qafqaz Rallisi üfüqi (landscape) rejimdə daha rahat oynanılır.
              </Text>
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#49588E',
  },
  splashHolder: {
    flex: 1,
    backgroundColor: '#49588E',
  },
  splashImage: {
    width: '100%',
    height: '100%',
  },
  rotateOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(10, 16, 30, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 9999,
  },
  rotateCard: {
    backgroundColor: 'rgba(18, 28, 48, 0.95)',
    borderColor: 'rgba(242, 204, 96, 0.55)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 22,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 8,
    maxWidth: 320,
  },
  rotateTitle: {
    color: '#FEF08A',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  rotateSubtitle: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
  },
});
