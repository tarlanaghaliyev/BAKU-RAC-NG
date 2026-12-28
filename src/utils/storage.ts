import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_UPGRADES,
  LICENSE_PLATES,
  MAX_UPGRADE_LEVEL,
} from '../data/vehicles';
import type {
  LicensePlateId,
  MapId,
  SavedProfile,
  VehicleId,
  VehicleUpgrades,
} from '../types/game';

const STORAGE_KEY_PROFILE_V3 = '@yoxus:profile_v3';
const LEGACY_STORAGE_KEY_V2 = '@yoxus:progress_v2';

const VALID_VEHICLES: VehicleId[] = [
  'vaz07',
  'niva4x4',
  'baku_taxi',
  'courier_moped',
];

const VALID_MAPS: MapId[] = [
  'dagustu_park',
  'baku_bulvar',
  'iceriseher',
  'qobustan',
];

export function createDefaultProfile(): SavedProfile {
  return {
    totalCoins: 0,
    selectedVehicleId: 'vaz07',
    selectedMapId: 'dagustu_park',
    selectedPlate: '10-YX-007',
    soundMuted: false,
    unlockedVehicles: ['vaz07'],
    unlockedMaps: ['dagustu_park'],
    bestDistanceByMap: {
      dagustu_park: 0,
      baku_bulvar: 0,
      iceriseher: 0,
      qobustan: 0,
    },
    upgradesByVehicle: {
      vaz07: { ...DEFAULT_UPGRADES },
      niva4x4: { ...DEFAULT_UPGRADES },
      baku_taxi: { ...DEFAULT_UPGRADES },
      courier_moped: { ...DEFAULT_UPGRADES },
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

function sanitizeDist(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.max(0, Math.floor(v))
    : 0;
}

function sanitizeProfile(raw: Partial<SavedProfile>): SavedProfile {
  const def = createDefaultProfile();

  const unlockedVehicles: VehicleId[] = Array.isArray(raw.unlockedVehicles)
    ? Array.from(
        new Set<VehicleId>([
          'vaz07',
          ...raw.unlockedVehicles.filter((v): v is VehicleId =>
            VALID_VEHICLES.includes(v as VehicleId)
          ),
        ])
      )
    : def.unlockedVehicles;

  const unlockedMaps: MapId[] = Array.isArray(raw.unlockedMaps)
    ? Array.from(
        new Set<MapId>([
          'dagustu_park',
          ...raw.unlockedMaps.filter((m): m is MapId =>
            VALID_MAPS.includes(m as MapId)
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

  const selectedPlate: LicensePlateId =
    raw.selectedPlate && LICENSE_PLATES.includes(raw.selectedPlate)
      ? raw.selectedPlate
      : '10-YX-007';

  const soundMuted = typeof raw.soundMuted === 'boolean' ? raw.soundMuted : false;

  const bestMapRaw: Partial<Record<MapId, number>> = raw.bestDistanceByMap ?? {};
  const bestDistanceByMap: Record<MapId, number> = {
    dagustu_park: sanitizeDist(bestMapRaw.dagustu_park),
    baku_bulvar: sanitizeDist(bestMapRaw.baku_bulvar),
    iceriseher: sanitizeDist(bestMapRaw.iceriseher),
    qobustan: sanitizeDist(bestMapRaw.qobustan),
  };

  const upgradesRaw: Partial<Record<VehicleId, Partial<VehicleUpgrades>>> =
    raw.upgradesByVehicle ?? {};
  const upgradesByVehicle: Record<VehicleId, VehicleUpgrades> = {
    vaz07: sanitizeUpgrades(upgradesRaw.vaz07),
    niva4x4: sanitizeUpgrades(upgradesRaw.niva4x4),
    baku_taxi: sanitizeUpgrades(upgradesRaw.baku_taxi),
    courier_moped: sanitizeUpgrades(upgradesRaw.courier_moped),
  };

  const totalCoins = sanitizeDist(raw.totalCoins);

  return {
    totalCoins,
    selectedVehicleId,
    selectedMapId,
    selectedPlate,
    soundMuted,
    unlockedVehicles,
    unlockedMaps,
    bestDistanceByMap,
    upgradesByVehicle,
  };
}

/**
 * Load full player profile from AsyncStorage, preserving Phase 2/3A progress seamlessly.
 */
export async function loadSavedProfile(): Promise<SavedProfile> {
  try {
    const rawV3 = await AsyncStorage.getItem(STORAGE_KEY_PROFILE_V3);
    if (rawV3) {
      return sanitizeProfile(JSON.parse(rawV3) as Partial<SavedProfile>);
    }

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
          iceriseher: 0,
          qobustan: 0,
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
