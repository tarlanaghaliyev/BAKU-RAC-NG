/**
 * Shared TypeScript interfaces for "Yoxuş" (Phase 3B: 4 Baku Vehicles, 4 Baku Maps,
 * Custom Azerbaijani License Plates, Offline Procedural Web Audio, and Audit Fixes).
 */

export type VehicleId = 'vaz07' | 'niva4x4' | 'baku_taxi' | 'courier_moped';
export type MapId = 'dagustu_park' | 'baku_bulvar' | 'iceriseher' | 'qobustan';
export type LicensePlateId =
  | '10-YX-007'
  | '90-BK-999'
  | '99-AZ-010'
  | '77-XZ-777';

export type UpgradeKey = 'engine' | 'suspension' | 'tires' | 'fuel';

export interface VehicleUpgrades {
  engine: number;     // 1..10 (Mühərrik)
  suspension: number; // 1..10 (Asqı)
  tires: number;      // 1..10 (Təkər)
  fuel: number;       // 1..10 (Çən)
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
}

export interface VehicleDisplayRatings {
  /** Visual 0..100 stat bar ratings for the Garage preview */
  speed: number;
  torque: number;
  stability: number;
}

export interface VehicleDefinition {
  id: VehicleId;
  name: string;
  subtitle: string;
  description: string;
  unlockCost: number;
  drivetrainLabel: string;
  accentColor: string;
  swatchColor: string;
  ratings: VehicleDisplayRatings;
  baseStats: VehicleBaseStats;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  unlockCost: number;
  accentColor: string;
  badgeText: string;
  hasXezriWind: boolean;
  hasMudPatches: boolean;
}

/** Resolved runtime physics/visual/audio configuration passed to WebView on run start. */
export interface RunSimulationConfig {
  vehicleId: VehicleId;
  mapId: MapId;
  licensePlate: LicensePlateId;
  soundMuted: boolean;
  upgrades: VehicleUpgrades;
  stats: VehicleBaseStats;
  hasXezriWind: boolean;
  hasMudPatches: boolean;
}

export type GameOverReason = 'CRASH' | 'OUT_OF_FUEL';
export type StuntKind = 'SALTO' | 'TEKER' | 'HAVA';
export type WindPhase = 'CALM' | 'WARNING' | 'GUST';

/** Throttled (~10 Hz) telemetry snapshot sent from the WebView simulation to React Native. */
export interface HudTelemetry {
  distance: number;
  maxDistance: number;
  speed: number;
  fuel: number;
  runCoins: number;
  isAirborne: boolean;
  turboRemaining: number;
  windPhase: WindPhase;
  windStrength: number;
  inMud: boolean;
  fps: number;
}

/** Immediate event payload when a run ends via roof crash or fuel depletion. */
export interface GameOverPayload {
  reason: GameOverReason;
  distance: number;
  maxDistance: number;
  runCoins: number;
}

/** Immediate pickup event for responsive haptics and instant HUD feedback. */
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
      runCoins: number;
      fuel: number;
    };

/** Immediate stunt award event for haptics and coin sync. */
export interface StuntPayload {
  stunt: StuntKind;
  bonus: number;
  label: string;
  runCoins: number;
}

/** Discriminated union of all messages sent from WebView -> React Native via postMessage. */
export type WebViewToRNMessage =
  | {
      type: 'READY';
    }
  | {
      type: 'HUD_UPDATE';
      payload: HudTelemetry;
    }
  | {
      type: 'PICKUP';
      payload: PickupPayload;
    }
  | {
      type: 'STUNT';
      payload: StuntPayload;
    }
  | {
      type: 'GAME_OVER';
      payload: GameOverPayload;
    };

/** Control state maintained on the React Native side and pushed immediately via injectJavaScript. */
export interface VehicleControlInput {
  throttle: 0 | 1;
  brake: 0 | 1;
}

/** Persistent player profile saved in AsyncStorage across sessions. */
export interface SavedProfile {
  totalCoins: number;
  selectedVehicleId: VehicleId;
  selectedMapId: MapId;
  selectedPlate: LicensePlateId;
  soundMuted: boolean;
  unlockedVehicles: VehicleId[];
  unlockedMaps: MapId[];
  bestDistanceByMap: Record<MapId, number>;
  upgradesByVehicle: Record<VehicleId, VehicleUpgrades>;
}

/** Complete UI state consumed by the React Native HUD overlay. */
export interface GameUiState {
  isReady: boolean;
  isGameOver: boolean;
  gameOverReason: GameOverReason | null;
  isNewRecord: boolean;
  distance: number;
  bestDistance: number;
  speed: number;
  fuel: number;
  runCoins: number;
  totalCoins: number;
  isAirborne: boolean;
  turboRemaining: number;
  windPhase: WindPhase;
  windStrength: number;
  inMud: boolean;
  soundMuted: boolean;
  selectedPlate: LicensePlateId;
  activeVehicleName: string;
  activeMapName: string;
  fps: number;
  showDebugFps: boolean;
}
