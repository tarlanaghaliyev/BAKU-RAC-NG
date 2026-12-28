/**
 * Shared TypeScript interfaces for the React Native <-> WebView physics bridge
 * in "Yoxuş" (Phase 2: Baku "Dağüstü Park" Core Gameplay MVP).
 */

export type GameOverReason = 'CRASH' | 'OUT_OF_FUEL';

export type StuntKind = 'SALTO' | 'TEKER' | 'HAVA';

/** Throttled (~10 Hz) telemetry snapshot sent from the WebView simulation to React Native. */
export interface HudTelemetry {
  /** Forward distance from start line in meters (>= 0). */
  distance: number;
  /** Best forward distance achieved in the current run in meters. */
  maxDistance: number;
  /** Current vehicle speed in km/h. */
  speed: number;
  /** Remaining fuel percentage (0 - 100). */
  fuel: number;
  /** Coins collected + stunt bonuses earned during the current run. */
  runCoins: number;
  /** True when both front and rear wheels are off the terrain. */
  isAirborne: boolean;
  /** Smoothed simulation/render framerate. */
  fps: number;
}

/** Immediate event payload when a run ends via roof crash or fuel depletion. */
export interface GameOverPayload {
  reason: GameOverReason;
  /** Frozen distance in meters at the moment the run ended. */
  distance: number;
  /** Best distance reached during the run in meters. */
  maxDistance: number;
  /** Total coins earned during this run (pickups + stunts). */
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
  /** 1 when QAZ pedal is pressed, 0 when released. */
  throttle: 0 | 1;
  /** 1 when ƏYLƏC pedal is pressed, 0 when released. */
  brake: 0 | 1;
}

/** Persistent player profile saved in AsyncStorage across sessions. */
export interface SavedProgress {
  totalCoins: number;
  bestDistance: number;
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
  fps: number;
  showDebugFps: boolean;
}
