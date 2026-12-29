/**
 * Shared TypeScript interfaces for "Yoxuş: Qafqaz Rallisi" (Master Studio Pack:
 * 17 Vehicles, 9 Azerbaijan Maps, Passive Bonuses, Real CC0 Web Audio,
 * Adaptive FPS Canvas 2D, Swipeable Garage, and Settings).
 */

export type VehicleId =
  | 'car_07'
  | 'car_niva'
  | 'car_taksi'
  | 'car_moped'
  | 'car_06'
  | 'car_astra'
  | 'car_elantra'
  | 'car_cruze'
  | 'car_prius'
  | 'car_e220'
  | 'car_sorento'
  | 'car_truck_village'
  | 'car_bakubus'
  | 'car_buggy'
  | 'car_supra'
  | 'car_m4'
  | 'car_gclass';

export type MapId =
  | 'map_bulvar'
  | 'map_dagustu'
  | 'map_icherisheher'
  | 'map_gobustan'
  | 'map_shahdag'
  | 'map_night_f1'
  | 'map_xinaliq'
  | 'map_lenkeran'
  | 'map_sheki';

/** Azerbaijani license plate string formatted as "XX-YY-ZZZ" (e.g. "99-AZ-010"). */
export type LicensePlateId = string;

export type UpgradeKey = 'engine' | 'suspension' | 'tires' | 'fuel';

export interface VehicleUpgrades {
  engine: number;     // 1..10 (Mühərrik)
  suspension: number; // 1..10 (Asqı)
  tires: number;      // 1..10 (Təkər)
  fuel: number;       // 1..10 (Çən)
}

export interface VehiclePassiveBonus {
  /** Short badge shown in Garage carousel & HUD */
  label: string;
  /** Wheelie stunt coin multiplier (e.g. 2 for car_07 & car_06) */
  wheelieCoinMultiplier?: number;
  /** Fraction of mud/snow grip penalty eliminated (0..1; 1 = full immunity) */
  mudSnowGripBonus?: number;
  /** Full immunity to mud/snow traction loss */
  mudSnowImmunity?: boolean;
  /** Extra coin pickup radius & magnet pull (e.g. 0.15 for car_taksi) */
  coinMagnetBonus?: number;
  /** Fuel burn multiplier (e.g. 0.60 for car_prius = -40% fuel burn) */
  fuelBurnMultiplier?: number;
  /** Armudu Nitro duration multiplier (e.g. 1.30 for car_supra & car_m4) */
  nitroDurationMultiplier?: number;
  /** General coin value multiplier (e.g. 1.35 for car_bakubus) */
  coinValueMultiplier?: number;
}

export interface VehicleBaseStats {
  mass: number;
  inertia: number;
  wheelRadius: number;
  rearMountX: number;
  frontMountX: number;
  mountY: number;
  strutMin: number;
  strutRest: number;
  strutMax: number;
  springK: number;
  damperBump: number;
  damperRebound: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  enginePeakForce: number;
  brakePeakForce: number;
  reversePeakForce: number;
  rearDriveShare: number;
  frontDriveShare: number;
  drivePitchArm: number;
  rwdAxleReaction: number;
  brakePitchArm: number;
  airPitchTorque: number;
  maxOmega: number;
  gripBase: number;
  gripNormalFactor: number;
  fuelIdleDrain: number;
  fuelThrottleDrain: number;
  /** Optional per-class nitro thrust multiplier (e.g. 1.32 for Sport/Drift cars) */
  nitroThrustMul?: number;
  /** Optional low-speed climbing torque boost (e.g. 1.32 for 4x4/Heavy, 1.18 default) */
  lowEndTorqueMul?: number;
  /** Optional mid-air coasting angular damping (lower = looser spin, higher = steadier) */
  airDamping?: number;
}

export interface VehicleDisplayRatings {
  speed: number;
  torque: number;
  stability: number;
}

export type RiderType = 'car' | 'moto';

export type GaugeStyle =
  | 'classic_retro'
  | 'sport_carbon'
  | 'luxury_silver'
  | 'hybrid_eco'
  | 'moto_retro'
  | 'commercial_diesel';

export interface VehicleDefinition {
  id: VehicleId;
  name: string;
  subtitle: string;
  description: string;
  unlockCost: number;
  drivetrainLabel: string;
  accentColor: string;
  swatchColor: string;
  riderType?: RiderType;
  gaugeStyle: GaugeStyle;
  passiveBonus: VehiclePassiveBonus;
  ratings: VehicleDisplayRatings;
  baseStats: VehicleBaseStats;
}

export type MapSurfaceType = 'asphalt' | 'cobble' | 'dirt' | 'mud' | 'snow' | 'f1';
export type MapWeatherType = 'none' | 'snow' | 'rain' | 'fog' | 'neon';

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  unlockCost: number;
  accentColor: string;
  badgeText: string;
  surfaceType: MapSurfaceType;
  weather: MapWeatherType;
  isCoastal: boolean;
  isDaylightCycle: boolean;
  hasBridges: boolean;
  hasRadarCameras: boolean;
  hasXezriWind: boolean;
  hasMudPatches: boolean;
  hasSnowPatches: boolean;
  hasSpeedBumps: boolean;
  hasCobbleBumps: boolean;
  /** Keys from WORLD_ART_DATA to inject for this map only (lightweight WebView payload) */
  landmarkKeys: string[];
  propKeys: string[];
  /** Visual road palette tuned to match the map's painted background */
  roadTopColor: string;
  roadBodyColor: string;
  subsoilTopColor: string;
  subsoilBotColor: string;
  horizonFogColor: string;
}

export type MissionId = 'mission_watermelon' | 'mission_wedding';

export type CargoType = 'watermelon' | 'pomegranate' | 'novruz_xonca';

export type TourStageId =
  | 'tour_absheron'
  | 'tour_lenkeran'
  | 'tour_gobustan'
  | 'tour_sheki'
  | 'tour_xinaliq';

/** Compact ghost replay frame: [timeSec, xMeters, yMeters, angleRad] sampled every 0.25s */
export type GhostSample = [number, number, number, number];

export interface PlayerStats {
  totalDistanceMeters: number;
  totalSmoothLandings: number;
  crashZoneCounts: Record<string, number>;
}

/** Resolved runtime physics/visual/audio configuration passed into the WebView builder. */
export interface RunSimulationConfig {
  vehicleId: VehicleId;
  riderType: RiderType;
  gaugeStyle: GaugeStyle;
  mapId: MapId;
  missionId?: MissionId;
  cargoType?: CargoType;
  tourStageId?: TourStageId;
  /** True when the player still has 100% full daily mission reward quota remaining today */
  missionFullRewardAvailable?: boolean;
  licensePlate: LicensePlateId;
  bestDistance: number;
  soundEnabled: boolean;
  musicWindEnabled: boolean;
  manualNitro: boolean;
  crashPhotoEnabled?: boolean;
  ghostEnabled?: boolean;
  ghostSamples?: GhostSample[];
  upgrades: VehicleUpgrades;
  stats: VehicleBaseStats;
  passiveBonus: VehiclePassiveBonus;
  surfaceType: MapSurfaceType;
  weather: MapWeatherType;
  isCoastal: boolean;
  isDaylightCycle: boolean;
  hasBridges: boolean;
  hasRadarCameras: boolean;
  hasXezriWind: boolean;
  hasMudPatches: boolean;
  hasSnowPatches: boolean;
  hasSpeedBumps: boolean;
  hasCobbleBumps: boolean;
  landmarkKeys: string[];
  propKeys: string[];
  roadTopColor: string;
  roadBodyColor: string;
  subsoilTopColor: string;
  subsoilBotColor: string;
  horizonFogColor: string;
}

export type GameOverReason =
  | 'CRASH'
  | 'OUT_OF_FUEL'
  | 'MISSION_COMPLETE'
  | 'MISSION_FAILED';
export type StuntKind = 'SALTO' | 'TEKER' | 'HAVA' | 'LANDING';
export type WindPhase = 'CALM' | 'WARNING' | 'GUST';

export interface MissionHudTelemetry {
  missionId: MissionId;
  cargoType?: CargoType;
  xoncaWarned?: boolean;
  melonsLeft?: number;
  melonsMax?: number;
  targetDistance?: number;
  bazaarMultiplier?: number;
  convoyDistance?: number;
  festivity?: number;
  timeRemaining?: number;
  holdProgress?: number;
  inConvoyZone?: boolean;
}

export interface BazaarCheckpointPayload {
  checkpointDist: number;
  nextCheckpointDist: number;
  cargoType?: CargoType;
  melonsIntact: number;
  melonsMax: number;
  multiplier: number;
  payoutCoins: number;
  payoutBlackGold: number;
  fullRewardActive: boolean;
}

export interface HudTelemetry {
  distance: number;
  maxDistance: number;
  speed: number;
  fuel: number;
  runCoins: number;
  isAirborne: boolean;
  turboRemaining: number;
  nitroCharge: number;
  nitroActive: boolean;
  windPhase: WindPhase;
  windStrength: number;
  inMud: boolean;
  inSnow: boolean;
  fps: number;
  missionHud?: MissionHudTelemetry;
}

export interface CoinBreakdown {
  road: number;
  stuntsAndMilestones: number;
  radar: number;
}

export interface GameOverPayload {
  reason: GameOverReason;
  distance: number;
  maxDistance: number;
  runCoins: number;
  runBlackGold?: number;
  coinBreakdown?: CoinBreakdown;
  snapshotUri?: string;
  missionId?: MissionId;
  missionSuccess?: boolean;
  missionTitle?: string;
  missionSubtitle?: string;
  missionBonusCoins?: number;
  missionBonusBlackGold?: number;
  deliveredMelons?: number;
  ghostSamples?: GhostSample[];
  smoothLandings?: number;
}

export type PickupPayload =
  | {
      kind: 'COIN';
      amount: number;
      runCoins: number;
      fuel: number;
    }
  | {
      kind: 'FUEL';
      runCoins: number;
      fuel: number;
    }
  | {
      kind: 'TURBO';
      duration: number;
      nitroCharge: number;
      runCoins: number;
      fuel: number;
    }
  | {
      kind: 'BLACK_GOLD';
      amount: number;
      runBlackGold: number;
      runCoins: number;
      fuel: number;
    };

export interface StuntPayload {
  stunt: StuntKind;
  bonus: number;
  label: string;
  runCoins: number;
  nitroCharge?: number;
}

export interface RadarPayload {
  speedKmh: number;
  bonus: number;
  runCoins: number;
}

export interface MilestonePayload {
  distance: number;
  bonus: number;
  runCoins: number;
  blackGoldBonus?: number;
  runBlackGold?: number;
}

export type WebViewToRNMessage =
  | { type: 'READY' }
  | { type: 'HUD_UPDATE'; payload: HudTelemetry }
  | { type: 'PICKUP'; payload: PickupPayload }
  | { type: 'STUNT'; payload: StuntPayload }
  | { type: 'RADAR'; payload: RadarPayload }
  | { type: 'MILESTONE'; payload: MilestonePayload }
  | { type: 'BAZAAR_CHECKPOINT'; payload: BazaarCheckpointPayload }
  | { type: 'GAME_OVER'; payload: GameOverPayload }
  | { type: 'KEY_ACTION'; payload: { action: 'RESTART' | 'PAUSE_TOGGLE' } };

export interface VehicleControlInput {
  throttle: 0 | 1;
  brake: 0 | 1;
}

export interface AppSettings {
  soundEnabled: boolean;
  musicWindEnabled: boolean;
  hapticsEnabled: boolean;
  manualNitro: boolean;
  crashPhotoEnabled?: boolean;
  showPhotoButton?: boolean;
  ghostCarEnabled?: boolean;
}

export type DailyTaskKind = 'distance' | 'flips' | 'radars';

export interface DailyTaskItem {
  id: string;
  kind: DailyTaskKind;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface DailyTasksState {
  dateKey: string;
  tasks: DailyTaskItem[];
  chestClaimed: boolean;
}

export interface TestDriveConfig {
  vehicleId?: VehicleId;
  mapId?: MapId;
}

/** Persistent player profile saved in AsyncStorage across sessions. */
export interface SavedProfile {
  totalCoins: number;
  blackGold: number;
  unlockedVipPlates: string[];
  completedMissions: MissionId[];
  dailyMissionRewardDate: string | null;
  dailyMissionCompletions: number;
  watermelonTotalDelivered: number;
  watermelonBestDelivered: number;
  weddingVictories: number;
  tutorialCompleted: boolean;
  ghostReplaysByMap: Partial<Record<MapId, GhostSample[]>>;
  stats: PlayerStats;
  tourStarsByStage: Record<string, number>;
  claimedTourChests: number[];
  selectedVehicleId: VehicleId;
  selectedMapId: MapId;
  selectedPlate: LicensePlateId;
  settings: AppSettings;
  dailyTasks: DailyTasksState;
  lastDailyClaimDate: string | null;
  dailyStreak: number;
  unlockedVehicles: VehicleId[];
  unlockedMaps: MapId[];
  bestDistanceByMap: Record<MapId, number>;
  upgradesByVehicle: Record<VehicleId, VehicleUpgrades>;
}

/** Complete UI state consumed by the React Native HUD overlay. */
export interface GameUiState {
  isReady: boolean;
  isTestDrive: boolean;
  activeMissionId: MissionId | null;
  activeCargoType?: CargoType;
  activeTourStageId?: TourStageId | null;
  missionHud?: MissionHudTelemetry;
  bazaarCheckpoint: BazaarCheckpointPayload | null;
  missionTitle?: string;
  missionSubtitle?: string;
  isGameOver: boolean;
  gameOverReason: GameOverReason | null;
  isNewRecord: boolean;
  canRevive: boolean;
  snapshotUri: string | null;
  distance: number;
  bestDistance: number;
  speed: number;
  fuel: number;
  runCoins: number;
  runBlackGold: number;
  totalBlackGold: number;
  coinBreakdown?: CoinBreakdown;
  totalCoins: number;
  isAirborne: boolean;
  turboRemaining: number;
  nitroCharge: number;
  nitroActive: boolean;
  windPhase: WindPhase;
  windStrength: number;
  inMud: boolean;
  inSnow: boolean;
  soundEnabled: boolean;
  selectedPlate: LicensePlateId;
  activeVehicleName: string;
  activeMapName: string;
  fps: number;
  showDebugFps: boolean;
}
