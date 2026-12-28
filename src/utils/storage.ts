import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_UPGRADES, MAX_UPGRADE_LEVEL } from '../data/vehicles';
import type {
  MapId,
  SavedProfile,
  VehicleId,
  VehicleUpgrades,
} from '../types/game';

const STORAGE_KEY_PROFILE_V3 = '@yoxus:profile_v3';
const LEGACY_STORAGE_KEY_V2 = '@yoxus:progress_v2';

export function createDefaultProfile(): SavedProfile {
  return {
    totalCoins: 0,
    selectedVehicleId: 'vaz07',
    selectedMapId: 'dagustu_park',
    unlockedVehicles: ['vaz07'],
    unlockedMaps: ['dagustu_park'],
    bestDistanceByMap: {
      dagustu_park: 0,
      baku_bulvar: 0,
    },
    upgradesByVehicle: {
      vaz07: { ...DEFAULT_UPGRADES },
      niva4x4: { ...DEFAULT_UPGRADES },
    },
  };
}

function clampLevel(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v)));
}

function sanitizeUpgrades(raw: Partial<VehicleUpgrades> | undefined): VehicleUpgrades {
  return {
    engine: clampLevel(raw?.engine),
    suspension: clampLevel(raw?.suspension),
    tires: clampLevel(raw?.tires),
    fuel: clampLevel(raw?.fuel),
  };
}

function sanitizeProfile(raw: Partial<SavedProfile>): SavedProfile {
  const def = createDefaultProfile();

  const unlockedVehicles: VehicleId[] = Array.isArray(raw.unlockedVehicles)
    ? Array.from(
        new Set<VehicleId>([
          'vaz07',
          ...raw.unlockedVehicles.filter(
            (v): v is VehicleId => v === 'vaz07' || v === 'niva4x4'
          ),
        ])
      )
    : def.unlockedVehicles;

  const unlockedMaps: MapId[] = Array.isArray(raw.unlockedMaps)
    ? Array.from(
        new Set<MapId>([
          'dagustu_park',
          ...raw.unlockedMaps.filter(
            (m): m is MapId => m === 'dagustu_park' || m === 'baku_bulvar'
          ),
        ])
      )
    : def.unlockedMaps;

  const selectedVehicleId: VehicleId =
    raw.selectedVehicleId && unlockedVehicles.includes(raw.selectedVehicleId)
      ? raw.selectedVehicleId
      : 'vaz07';

  const selectedMapId: MapId =
    raw.selectedMapId && unlockedMaps.includes(raw.selectedMapId)
      ? raw.selectedMapId
      : 'dagustu_park';

  const bestMapRaw: Partial<Record<MapId, number>> = raw.bestDistanceByMap ?? {};
  const bestDistanceByMap: Record<MapId, number> = {
    dagustu_park:
      typeof bestMapRaw.dagustu_park === 'number' &&
      Number.isFinite(bestMapRaw.dagustu_park)
        ? Math.max(0, Math.floor(bestMapRaw.dagustu_park))
        : 0,
    baku_bulvar:
      typeof bestMapRaw.baku_bulvar === 'number' &&
      Number.isFinite(bestMapRaw.baku_bulvar)
        ? Math.max(0, Math.floor(bestMapRaw.baku_bulvar))
        : 0,
  };

  const upgradesRaw: Partial<Record<VehicleId, Partial<VehicleUpgrades>>> =
    raw.upgradesByVehicle ?? {};
  const upgradesByVehicle: Record<VehicleId, VehicleUpgrades> = {
    vaz07: sanitizeUpgrades(upgradesRaw.vaz07),
    niva4x4: sanitizeUpgrades(upgradesRaw.niva4x4),
  };

  const totalCoins =
    typeof raw.totalCoins === 'number' && Number.isFinite(raw.totalCoins)
      ? Math.max(0, Math.floor(raw.totalCoins))
      : 0;

  return {
    totalCoins,
    selectedVehicleId,
    selectedMapId,
    unlockedVehicles,
    unlockedMaps,
    bestDistanceByMap,
    upgradesByVehicle,
  };
}

/**
 * Load full player profile from AsyncStorage, migrating Phase 2 coins & record if present.
 */
export async function loadSavedProfile(): Promise<SavedProfile> {
  try {
    const rawV3 = await AsyncStorage.getItem(STORAGE_KEY_PROFILE_V3);
    if (rawV3) {
      return sanitizeProfile(JSON.parse(rawV3) as Partial<SavedProfile>);
    }

    // Seamless migration from Phase 2 storage key
    const rawV2 = await AsyncStorage.getItem(LEGACY_STORAGE_KEY_V2);
    if (rawV2) {
      const legacy = JSON.parse(rawV2) as {
        totalCoins?: number;
        bestDistance?: number;
      };
      const migrated = sanitizeProfile({
        totalCoins: legacy.totalCoins ?? 0,
        bestDistanceByMap: {
          dagustu_park: legacy.bestDistance ?? 0,
          baku_bulvar: 0,
        },
      });
      await AsyncStorage.setItem(STORAGE_KEY_PROFILE_V3, JSON.stringify(migrated));
      return migrated;
    }

    return createDefaultProfile();
  } catch {
    return createDefaultProfile();
  }
}

/**
 * Persist full player profile to AsyncStorage.
 */
export async function saveProfile(profile: SavedProfile): Promise<void> {
  try {
    const sanitized = sanitizeProfile(profile);
    await AsyncStorage.setItem(STORAGE_KEY_PROFILE_V3, JSON.stringify(sanitized));
  } catch {
    // Never interrupt gameplay on storage I/O error
  }
}
