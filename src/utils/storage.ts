import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAPS } from '../data/maps';
import {
  DEFAULT_UPGRADES,
  LICENSE_PLATES,
  MAX_UPGRADE_LEVEL,
  VEHICLES,
} from '../data/vehicles';
import type {
  AppSettings,
  DailyTaskItem,
  DailyTasksState,
  GhostSample,
  LicensePlateId,
  MapId,
  MissionId,
  PlayerStats,
  SavedProfile,
  VehicleId,
  VehicleUpgrades,
} from '../types/game';

const STORAGE_KEY_PROFILE_V4 = '@yoxus:profile_v4';
const LEGACY_STORAGE_KEY_V3 = '@yoxus:profile_v3';

const VALID_VEHICLES: VehicleId[] = VEHICLES.map((v) => v.id);
const VALID_MAPS: MapId[] = MAPS.map((m) => m.id);

const LEGACY_VEHICLE_MAP: Record<string, VehicleId> = {
  vaz07: 'car_07',
  niva4x4: 'car_niva',
  baku_taxi: 'car_taksi',
  courier_moped: 'car_moped',
};

const LEGACY_MAP_MAP: Record<string, MapId> = {
  dagustu_park: 'map_dagustu',
  baku_bulvar: 'map_bulvar',
  iceriseher: 'map_icherisheher',
  qobustan: 'map_gobustan',
};

function mapVehicleId(id: string): VehicleId | null {
  if (VALID_VEHICLES.includes(id as VehicleId)) return id as VehicleId;
  return LEGACY_VEHICLE_MAP[id] ?? null;
}

function mapMapId(id: string): MapId | null {
  if (VALID_MAPS.includes(id as MapId)) return id as MapId;
  return LEGACY_MAP_MAP[id] ?? null;
}

export const DAILY_LOGIN_REWARDS = [500, 750, 1200, 1500, 2000, 3000, 5000] as const;

export function getTodayDateKey(): string {
  return getDateKeyOffset(0);
}

export function getDateKeyOffset(dayOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface DailyLoginStatus {
  canClaim: boolean;
  claimedToday: boolean;
  /** 1..7 day index of the next claimable (or today's claimed) reward */
  activeDay: number;
  rewardCoins: number;
}

export function getDailyLoginStatus(profile: SavedProfile): DailyLoginStatus {
  const today = getTodayDateKey();
  const yesterday = getDateKeyOffset(-1);
  const streak = Math.max(0, Math.min(7, Math.floor(profile.dailyStreak || 0)));

  if (profile.lastDailyClaimDate === today) {
    const claimedDay = Math.max(1, streak || 1);
    return {
      canClaim: false,
      claimedToday: true,
      activeDay: claimedDay,
      rewardCoins: DAILY_LOGIN_REWARDS[claimedDay - 1],
    };
  }

  const nextDay =
    profile.lastDailyClaimDate === yesterday && streak >= 1 && streak < 7
      ? streak + 1
      : 1;

  return {
    canClaim: true,
    claimedToday: false,
    activeDay: nextDay,
    rewardCoins: DAILY_LOGIN_REWARDS[nextDay - 1],
  };
}

export const DAILY_FULL_MISSION_REWARD_LIMIT = 3;

export interface DailyMissionRewardStatus {
  dateKey: string;
  completedToday: number;
  remainingFull: number;
  limit: number;
  hasFullReward: boolean;
}

export function getDailyMissionRewardStatus(
  profile: SavedProfile
): DailyMissionRewardStatus {
  const today = getTodayDateKey();
  const completedToday =
    profile.dailyMissionRewardDate === today
      ? Math.max(0, Math.floor(profile.dailyMissionCompletions || 0))
      : 0;
  const remainingFull = Math.max(
    0,
    DAILY_FULL_MISSION_REWARD_LIMIT - completedToday
  );
  return {
    dateKey: today,
    completedToday,
    remainingFull,
    limit: DAILY_FULL_MISSION_REWARD_LIMIT,
    hasFullReward: remainingFull > 0,
  };
}

export function createDailyTasksForDate(dateKey: string): DailyTasksState {
  const tasks: DailyTaskItem[] = [
    {
      id: 'daily_dist_500',
      kind: 'distance',
      title: '500m sür',
      target: 500,
      progress: 0,
      rewardCoins: 250,
      claimed: false,
    },
    {
      id: 'daily_flips_3',
      kind: 'flips',
      title: '3 salto vur',
      target: 3,
      progress: 0,
      rewardCoins: 350,
      claimed: false,
    },
    {
      id: 'daily_radar_2',
      kind: 'radars',
      title: 'Radardan 60+ km/saat ilə keç',
      target: 2,
      progress: 0,
      rewardCoins: 300,
      claimed: false,
    },
  ];
  return { dateKey, tasks, chestClaimed: false };
}

export function createDefaultSettings(): AppSettings {
  return {
    soundEnabled: true,
    musicWindEnabled: true,
    hapticsEnabled: true,
    manualNitro: true,
    crashPhotoEnabled: true,
    showPhotoButton: false,
    ghostCarEnabled: true,
  };
}

export function createDefaultStats(): PlayerStats {
  return {
    totalDistanceMeters: 0,
    totalSmoothLandings: 0,
    crashZoneCounts: {},
  };
}

export function createDefaultProfile(): SavedProfile {
  const bestDistanceByMap = {} as Record<MapId, number>;
  for (const m of VALID_MAPS) bestDistanceByMap[m] = 0;

  const upgradesByVehicle = {} as Record<VehicleId, VehicleUpgrades>;
  for (const v of VALID_VEHICLES) upgradesByVehicle[v] = { ...DEFAULT_UPGRADES };

  return {
    totalCoins: 0,
    blackGold: 10,
    unlockedVipPlates: [],
    completedMissions: [],
    dailyMissionRewardDate: null,
    dailyMissionCompletions: 0,
    watermelonTotalDelivered: 0,
    watermelonBestDelivered: 0,
    weddingVictories: 0,
    tutorialCompleted: false,
    ghostReplaysByMap: {},
    stats: createDefaultStats(),
    tourStarsByStage: {},
    claimedTourChests: [],
    selectedVehicleId: 'car_07',
    selectedMapId: 'map_bulvar',
    selectedPlate: '10-YX-007',
    settings: createDefaultSettings(),
    dailyTasks: createDailyTasksForDate(getTodayDateKey()),
    lastDailyClaimDate: null,
    dailyStreak: 0,
    unlockedVehicles: ['car_07'],
    unlockedMaps: ['map_bulvar'],
    bestDistanceByMap,
    upgradesByVehicle,
  };
}

function clampLevel(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v)));
}

function sanitizeUpgrades(
  raw: Partial<VehicleUpgrades> | undefined
): VehicleUpgrades {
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

function sanitizeDailyTasks(raw: DailyTasksState | undefined): DailyTasksState {
  const today = getTodayDateKey();
  if (!raw || raw.dateKey !== today || !Array.isArray(raw.tasks) || raw.tasks.length !== 3) {
    return createDailyTasksForDate(today);
  }
  const base = createDailyTasksForDate(today);
  return {
    dateKey: today,
    chestClaimed: Boolean(raw.chestClaimed),
    tasks: base.tasks.map((defTask, idx) => {
      const saved = raw.tasks[idx];
      if (!saved || saved.id !== defTask.id) return defTask;
      return {
        ...defTask,
        progress: Math.min(defTask.target, sanitizeDist(saved.progress)),
        claimed: Boolean(saved.claimed),
      };
    }),
  };
}

interface RawSavedProfile extends Partial<SavedProfile> {
  soundMuted?: boolean;
}

function sanitizeProfile(raw: RawSavedProfile): SavedProfile {
  const def = createDefaultProfile();

  const unlockedVehiclesSet = new Set<VehicleId>(['car_07']);
  if (Array.isArray(raw.unlockedVehicles)) {
    for (const item of raw.unlockedVehicles) {
      const mapped = mapVehicleId(String(item));
      if (mapped) unlockedVehiclesSet.add(mapped);
    }
  }
  const unlockedVehicles = Array.from(unlockedVehiclesSet);

  const unlockedMapsSet = new Set<MapId>(['map_bulvar']);
  if (Array.isArray(raw.unlockedMaps)) {
    for (const item of raw.unlockedMaps) {
      const mapped = mapMapId(String(item));
      if (mapped) unlockedMapsSet.add(mapped);
    }
  }
  const unlockedMaps = Array.from(unlockedMapsSet);

  const mappedSelectedVeh = raw.selectedVehicleId
    ? mapVehicleId(String(raw.selectedVehicleId))
    : null;
  const selectedVehicleId: VehicleId =
    mappedSelectedVeh && unlockedVehicles.includes(mappedSelectedVeh)
      ? mappedSelectedVeh
      : 'car_07';

  const mappedSelectedMap = raw.selectedMapId
    ? mapMapId(String(raw.selectedMapId))
    : null;
  const selectedMapId: MapId =
    mappedSelectedMap && unlockedMaps.includes(mappedSelectedMap)
      ? mappedSelectedMap
      : 'map_bulvar';

  const rawPlate =
    typeof raw.selectedPlate === 'string'
      ? raw.selectedPlate.trim().toUpperCase()
      : '';
  const selectedPlate: LicensePlateId =
    /^\d{2}-[A-Z]{2}-\d{3}$/.test(rawPlate) || LICENSE_PLATES.includes(rawPlate)
      ? rawPlate
      : '10-YX-007';

  const rawSettings = raw.settings as Partial<AppSettings> | undefined;
  const legacySoundEnabled =
    typeof raw.soundMuted === 'boolean' ? !raw.soundMuted : true;
  const settings: AppSettings = {
    soundEnabled:
      typeof rawSettings?.soundEnabled === 'boolean'
        ? rawSettings.soundEnabled
        : legacySoundEnabled,
    musicWindEnabled:
      typeof rawSettings?.musicWindEnabled === 'boolean'
        ? rawSettings.musicWindEnabled
        : true,
    hapticsEnabled:
      typeof rawSettings?.hapticsEnabled === 'boolean'
        ? rawSettings.hapticsEnabled
        : true,
    manualNitro:
      typeof rawSettings?.manualNitro === 'boolean'
        ? rawSettings.manualNitro
        : true,
    crashPhotoEnabled:
      typeof rawSettings?.crashPhotoEnabled === 'boolean'
        ? rawSettings.crashPhotoEnabled
        : true,
    showPhotoButton:
      typeof rawSettings?.showPhotoButton === 'boolean'
        ? rawSettings.showPhotoButton
        : false,
    ghostCarEnabled:
      typeof rawSettings?.ghostCarEnabled === 'boolean'
        ? rawSettings.ghostCarEnabled
        : true,
  };

  const ghostReplaysByMap: Partial<Record<MapId, GhostSample[]>> = {};
  const rawGhosts = raw.ghostReplaysByMap as Record<string, unknown> | undefined;
  if (rawGhosts && typeof rawGhosts === 'object') {
    for (const [k, v] of Object.entries(rawGhosts)) {
      const mapped = mapMapId(k);
      if (mapped && Array.isArray(v) && v.length >= 2) {
        const cleaned: GhostSample[] = [];
        const limit = Math.min(v.length, 900);
        for (let i = 0; i < limit; i++) {
          const s = v[i];
          if (
            Array.isArray(s) &&
            s.length === 4 &&
            typeof s[0] === 'number' &&
            typeof s[1] === 'number' &&
            typeof s[2] === 'number' &&
            typeof s[3] === 'number' &&
            Number.isFinite(s[0]) &&
            Number.isFinite(s[1]) &&
            Number.isFinite(s[2]) &&
            Number.isFinite(s[3])
          ) {
            cleaned.push([s[0], s[1], s[2], s[3]]);
          }
        }
        if (cleaned.length >= 2) ghostReplaysByMap[mapped] = cleaned;
      }
    }
  }

  const rawStats = raw.stats as Partial<PlayerStats> | undefined;
  const crashZoneCounts: Record<string, number> = {};
  if (rawStats?.crashZoneCounts && typeof rawStats.crashZoneCounts === 'object') {
    for (const [zk, zv] of Object.entries(rawStats.crashZoneCounts)) {
      if (typeof zv === 'number' && Number.isFinite(zv) && zv > 0) {
        crashZoneCounts[zk] = Math.floor(zv);
      }
    }
  }
  const stats: PlayerStats = {
    totalDistanceMeters: sanitizeDist(rawStats?.totalDistanceMeters),
    totalSmoothLandings: sanitizeDist(rawStats?.totalSmoothLandings),
    crashZoneCounts,
  };

  const bestDistanceByMap = { ...def.bestDistanceByMap };
  const rawBest = raw.bestDistanceByMap as Record<string, unknown> | undefined;
  if (rawBest && typeof rawBest === 'object') {
    for (const [k, v] of Object.entries(rawBest)) {
      const mapped = mapMapId(k);
      if (mapped) {
        bestDistanceByMap[mapped] = Math.max(
          bestDistanceByMap[mapped],
          sanitizeDist(v)
        );
      }
    }
  }

  const upgradesByVehicle = { ...def.upgradesByVehicle };
  const rawUpgrades = raw.upgradesByVehicle as
    | Record<string, Partial<VehicleUpgrades>>
    | undefined;
  if (rawUpgrades && typeof rawUpgrades === 'object') {
    for (const [k, v] of Object.entries(rawUpgrades)) {
      const mapped = mapVehicleId(k);
      if (mapped) {
        upgradesByVehicle[mapped] = sanitizeUpgrades(v);
      }
    }
  }

  const lastDailyClaimDate =
    typeof raw.lastDailyClaimDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDailyClaimDate)
      ? raw.lastDailyClaimDate
      : null;
  const dailyStreak =
    typeof raw.dailyStreak === 'number' && Number.isFinite(raw.dailyStreak)
      ? Math.max(0, Math.min(7, Math.floor(raw.dailyStreak)))
      : 0;

  const blackGold =
    typeof raw.blackGold === 'number' && Number.isFinite(raw.blackGold)
      ? Math.max(0, Math.floor(raw.blackGold))
      : 10;
  const unlockedVipPlates = Array.isArray(raw.unlockedVipPlates)
    ? raw.unlockedVipPlates
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.toUpperCase())
    : [];

  const completedMissions: MissionId[] = Array.isArray(raw.completedMissions)
    ? Array.from(
        new Set(
          raw.completedMissions.filter(
            (m): m is MissionId =>
              m === 'mission_watermelon' || m === 'mission_wedding'
          )
        )
      )
    : [];

  const todayKey = getTodayDateKey();
  const dailyMissionRewardDate =
    typeof raw.dailyMissionRewardDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.dailyMissionRewardDate)
      ? raw.dailyMissionRewardDate
      : null;
  const dailyMissionCompletions =
    dailyMissionRewardDate === todayKey &&
    typeof raw.dailyMissionCompletions === 'number' &&
    Number.isFinite(raw.dailyMissionCompletions)
      ? Math.max(0, Math.floor(raw.dailyMissionCompletions))
      : 0;

  const tourStarsByStage: Record<string, number> = {};
  const rawTourStars = raw.tourStarsByStage as Record<string, unknown> | undefined;
  if (rawTourStars && typeof rawTourStars === 'object') {
    for (const [k, v] of Object.entries(rawTourStars)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        tourStarsByStage[k] = Math.max(0, Math.min(3, Math.floor(v)));
      }
    }
  }
  const claimedTourChests: number[] = Array.isArray(raw.claimedTourChests)
    ? Array.from(
        new Set(
          raw.claimedTourChests.filter(
            (n): n is number => n === 3 || n === 9 || n === 15
          )
        )
      )
    : [];

  return {
    totalCoins: sanitizeDist(raw.totalCoins),
    blackGold,
    unlockedVipPlates,
    completedMissions,
    dailyMissionRewardDate: dailyMissionRewardDate === todayKey ? todayKey : null,
    dailyMissionCompletions,
    watermelonTotalDelivered: sanitizeDist(raw.watermelonTotalDelivered),
    watermelonBestDelivered: sanitizeDist(raw.watermelonBestDelivered),
    weddingVictories: sanitizeDist(raw.weddingVictories),
    tutorialCompleted: Boolean(raw.tutorialCompleted),
    ghostReplaysByMap,
    stats,
    tourStarsByStage,
    claimedTourChests,
    selectedVehicleId,
    selectedMapId,
    selectedPlate,
    settings,
    dailyTasks: sanitizeDailyTasks(raw.dailyTasks),
    lastDailyClaimDate,
    dailyStreak,
    unlockedVehicles,
    unlockedMaps,
    bestDistanceByMap,
    upgradesByVehicle,
  };
}

export async function loadSavedProfile(): Promise<SavedProfile> {
  try {
    const rawV4 = await AsyncStorage.getItem(STORAGE_KEY_PROFILE_V4);
    if (rawV4) {
      return sanitizeProfile(JSON.parse(rawV4) as RawSavedProfile);
    }

    const rawV3 = await AsyncStorage.getItem(LEGACY_STORAGE_KEY_V3);
    if (rawV3) {
      const migrated = sanitizeProfile(JSON.parse(rawV3) as RawSavedProfile);
      await AsyncStorage.setItem(
        STORAGE_KEY_PROFILE_V4,
        JSON.stringify(migrated)
      );
      return migrated;
    }

    return createDefaultProfile();
  } catch {
    return createDefaultProfile();
  }
}

export async function saveProfile(profile: SavedProfile): Promise<void> {
  try {
    const sanitized = sanitizeProfile(profile);
    await AsyncStorage.setItem(
      STORAGE_KEY_PROFILE_V4,
      JSON.stringify(sanitized)
    );
  } catch {
    // Ignore storage I/O errors during gameplay
  }
}

export async function resetSavedProfile(): Promise<SavedProfile> {
  const fresh = createDefaultProfile();
  try {
    await AsyncStorage.setItem(STORAGE_KEY_PROFILE_V4, JSON.stringify(fresh));
    await AsyncStorage.removeItem(LEGACY_STORAGE_KEY_V3);
  } catch {
    // Ignore
  }
  return fresh;
}
