import type { ImageSourcePropType } from 'react-native';
import type { UpgradeKey, VehicleId } from '../types/game';

/**
 * Centralized static require(...) asset registry for 100% offline Expo Go bundling.
 */
export const UI_ASSETS = {
  bgMenu: require('../../assets/ui/bg_menu.jpg') as ImageSourcePropType,
  bgGarage: require('../../assets/ui/bg_garage.jpg') as ImageSourcePropType,
  logoYoxus: require('../../assets/ui/logo_yoxus.png') as ImageSourcePropType,
  pedalBrake: require('../../assets/ui/pedal_brake.png') as ImageSourcePropType,
  pedalGas: require('../../assets/ui/pedal_gas.png') as ImageSourcePropType,
  pickupCoin: require('../../assets/sprites/pickup_coin.png') as ImageSourcePropType,
  driver: require('../../assets/sprites/driver.png') as ImageSourcePropType,
} as const;

export const UPGRADE_ICONS: Record<UpgradeKey, ImageSourcePropType> = {
  engine: require('../../assets/ui/icon_engine.png') as ImageSourcePropType,
  suspension: require('../../assets/ui/icon_suspension.png') as ImageSourcePropType,
  tires: require('../../assets/ui/icon_tires.png') as ImageSourcePropType,
  fuel: require('../../assets/ui/icon_fuel.png') as ImageSourcePropType,
};

export interface VehicleSpriteMeta {
  chassis: ImageSourcePropType;
  wheel: ImageSourcePropType;
  /** Aspect ratio (width / height) of the chassis PNG */
  aspect: number;
  /** Normalized wheel arch X positions (0..1 of chassis width) */
  uRear: number;
  uFront: number;
  /** Normalized wheel center Y position (0..1 of chassis height from top) */
  vWheel: number;
  /** Wheel visual diameter as a fraction of chassis width (for Garage previews) */
  wheelWidthFrac: number;
  /** Normalized driver center position & size fraction of chassis width */
  drvU: number;
  drvV: number;
  drvSizeFrac: number;
}

export const VEHICLE_SPRITES: Record<VehicleId, VehicleSpriteMeta> = {
  vaz07: {
    chassis: require('../../assets/sprites/car_07_chassis.png') as ImageSourcePropType,
    wheel: require('../../assets/sprites/car_07_wheel.png') as ImageSourcePropType,
    aspect: 448 / 253,
    uRear: 0.268,
    uFront: 0.818,
    vWheel: 0.755,
    wheelWidthFrac: 0.205,
    drvU: 0.562,
    drvV: 0.455,
    drvSizeFrac: 0.212,
  },
  niva4x4: {
    chassis: require('../../assets/sprites/car_niva_chassis.png') as ImageSourcePropType,
    wheel: require('../../assets/sprites/car_niva_wheel.png') as ImageSourcePropType,
    aspect: 448 / 223,
    uRear: 0.262,
    uFront: 0.824,
    vWheel: 0.905,
    wheelWidthFrac: 0.258,
    drvU: 0.525,
    drvV: 0.530,
    drvSizeFrac: 0.232,
  },
  baku_taxi: {
    chassis: require('../../assets/sprites/car_taxi_chassis.png') as ImageSourcePropType,
    wheel: require('../../assets/sprites/car_taxi_wheel.png') as ImageSourcePropType,
    aspect: 448 / 254,
    uRear: 0.222,
    uFront: 0.818,
    vWheel: 0.810,
    wheelWidthFrac: 0.205,
    drvU: 0.570,
    drvV: 0.460,
    drvSizeFrac: 0.208,
  },
  courier_moped: {
    chassis: require('../../assets/sprites/car_moped_chassis.png') as ImageSourcePropType,
    wheel: require('../../assets/sprites/car_moped_wheel.png') as ImageSourcePropType,
    aspect: 408 / 233,
    uRear: 0.272,
    uFront: 0.810,
    vWheel: 0.795,
    wheelWidthFrac: 0.232,
    drvU: 0.505,
    drvV: 0.295,
    drvSizeFrac: 0.375,
  },
};
