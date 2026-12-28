import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { NavigationBar } from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { getMapById } from './src/data/maps';
import {
  MAX_UPGRADE_LEVEL,
  getUpgradeCost,
  getVehicleById,
} from './src/data/vehicles';
import { GameScreen } from './src/screens/GameScreen';
import { GarageScreen, type GarageTab } from './src/screens/GarageScreen';
import { MainMenuScreen } from './src/screens/MainMenuScreen';
import type {
  LicensePlateId,
  MapId,
  SavedProfile,
  UpgradeKey,
  VehicleId,
} from './src/types/game';
import {
  createDefaultProfile,
  loadSavedProfile,
  saveProfile,
} from './src/utils/storage';

type AppScreen = 'menu' | 'garage' | 'game';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [garageTab, setGarageTab] = useState<GarageTab>('upgrades');
  const [profile, setProfile] = useState<SavedProfile>(() =>
    createDefaultProfile()
  );
  const profileRef = useRef<SavedProfile>(profile);

  useEffect(() => {
    let mounted = true;

    ScreenOrientation.lockAsync(
      ScreenOrientation.OrientationLock.LANDSCAPE
    ).catch(() => {
      if (!mounted) return;
    });

    if (Platform.OS === 'android') {
      try {
        NavigationBar.setHidden(true);
      } catch {
        // Ignore on unsupported environments
      }
    }

    loadSavedProfile().then((loaded) => {
      if (!mounted) return;
      profileRef.current = loaded;
      setProfile(loaded);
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

  const handleToggleSound = useCallback(() => {
    const cur = profileRef.current;
    persistProfile({
      ...cur,
      soundMuted: !cur.soundMuted,
    });
    Haptics.selectionAsync().catch(() => {});
  }, [persistProfile]);

  const handleSelectPlate = useCallback(
    (plate: LicensePlateId) => {
      const cur = profileRef.current;
      if (cur.selectedPlate === plate) return;
      persistProfile({
        ...cur,
        selectedPlate: plate,
      });
      Haptics.selectionAsync().catch(() => {});
    },
    [persistProfile]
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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    },
    [persistProfile]
  );

  const handleSelectOrUnlockVehicle = useCallback(
    (vehicleId: VehicleId) => {
      const cur = profileRef.current;
      const veh = getVehicleById(vehicleId);
      const unlocked = cur.unlockedVehicles.includes(vehicleId);

      if (unlocked) {
        if (cur.selectedVehicleId === vehicleId) return;
        persistProfile({
          ...cur,
          selectedVehicleId: vehicleId,
        });
        Haptics.selectionAsync().catch(() => {});
        return;
      }

      if (cur.totalCoins < veh.unlockCost) return;

      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins - veh.unlockCost,
        unlockedVehicles: [...cur.unlockedVehicles, vehicleId],
        selectedVehicleId: vehicleId,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    },
    [persistProfile]
  );

  const handleSelectOrUnlockMap = useCallback(
    (mapId: MapId) => {
      const cur = profileRef.current;
      const map = getMapById(mapId);
      const unlocked = cur.unlockedMaps.includes(mapId);

      if (unlocked) {
        if (cur.selectedMapId === mapId) return;
        persistProfile({
          ...cur,
          selectedMapId: mapId,
        });
        Haptics.selectionAsync().catch(() => {});
        return;
      }

      if (cur.totalCoins < map.unlockCost) return;

      persistProfile({
        ...cur,
        totalCoins: cur.totalCoins - map.unlockCost,
        unlockedMaps: [...cur.unlockedMaps, mapId],
        selectedMapId: mapId,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    },
    [persistProfile]
  );

  const handleCommitRun = useCallback(
    (
      finalDistance: number,
      finalRunCoins: number
    ): { nextProfile: SavedProfile; isNewRecord: boolean } => {
      const cur = profileRef.current;
      const mapId = cur.selectedMapId;
      const prevBest = cur.bestDistanceByMap[mapId] ?? 0;
      const isNewRecord = finalDistance > prevBest && finalDistance > 0;

      const nextProfile: SavedProfile = {
        ...cur,
        totalCoins: cur.totalCoins + Math.max(0, finalRunCoins),
        bestDistanceByMap: {
          ...cur.bestDistanceByMap,
          [mapId]: Math.max(prevBest, finalDistance),
        },
      };

      persistProfile(nextProfile);
      return { nextProfile, isNewRecord };
    },
    [persistProfile]
  );

  const handleLaunchGame = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setScreen('game');
  }, []);

  const handleOpenGarage = useCallback((tab: GarageTab = 'upgrades') => {
    Haptics.selectionAsync().catch(() => {});
    setGarageTab(tab);
    setScreen('garage');
  }, []);

  const handleReturnHome = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setScreen('menu');
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={[]} style={styles.root}>
        <StatusBar hidden style="light" />
        <NavigationBar hidden />

        {screen === 'menu' ? (
          <MainMenuScreen
            profile={profile}
            onPlay={handleLaunchGame}
            onOpenGarage={() => handleOpenGarage('upgrades')}
            onOpenMaps={() => handleOpenGarage('maps')}
            onToggleSound={handleToggleSound}
          />
        ) : null}

        {screen === 'garage' ? (
          <GarageScreen
            profile={profile}
            initialTab={garageTab}
            onBuyUpgrade={handleBuyUpgrade}
            onSelectOrUnlockVehicle={handleSelectOrUnlockVehicle}
            onSelectOrUnlockMap={handleSelectOrUnlockMap}
            onSelectPlate={handleSelectPlate}
            onDrive={handleLaunchGame}
            onReturnHome={handleReturnHome}
          />
        ) : null}

        {screen === 'game' ? (
          <GameScreen
            profile={profile}
            onCommitRun={handleCommitRun}
            onOpenGarage={() => handleOpenGarage('upgrades')}
            onReturnHome={handleReturnHome}
            onToggleSound={handleToggleSound}
          />
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E1526',
  },
});
