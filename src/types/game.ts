/**
 * Shared TypeScript interfaces for the React Native <-> WebView physics bridge
 * in "Yoxuş" (Phase 1: Greybox Physics Prototype).
 */

/** Throttled (~10 Hz) telemetry snapshot sent from the WebView simulation to React Native. */
export interface HudTelemetry {
  /** Forward distance from start line in meters (>= 0). */
  distance: number;
  /** Best forward distance achieved in the current run in meters. */
  maxDistance: number;
  /** Current vehicle speed in km/h. */
  speed: number;
  /** True when both front and rear wheels are off the terrain. */
  isAirborne: boolean;
  /** Smoothed simulation/render framerate. */
  fps: number;
}

/** Immediate payload emitted when the chassis roof (driver head zone) hits terrain. */
export interface CrashPayload {
  /** Distance in meters where the crash occurred. */
  distance: number;
  /** Best distance reached during the run in meters. */
  maxDistance: number;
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
      type: 'CRASH';
      payload: CrashPayload;
    };

/** Control state maintained on the React Native side and pushed immediately via injectJavaScript. */
export interface VehicleControlInput {
  /** 1 when QAZ pedal is pressed, 0 when released. */
  throttle: 0 | 1;
  /** 1 when ƏYLƏC pedal is pressed, 0 when released. */
  brake: 0 | 1;
}

/** Complete UI state consumed by the React Native HUD overlay. */
export interface GameUiState {
  isReady: boolean;
  isCrashed: boolean;
  distance: number;
  maxDistance: number;
  speed: number;
  isAirborne: boolean;
  fps: number;
  showDebugFps: boolean;
}
