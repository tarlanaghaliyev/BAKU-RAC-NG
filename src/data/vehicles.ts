import type {
  LicensePlateId,
  UpgradeKey,
  VehicleBaseStats,
  VehicleDefinition,
  VehicleId,
  VehicleUpgrades,
} from '../types/game';

export const MAX_UPGRADE_LEVEL = 10;

export const LICENSE_PLATES: LicensePlateId[] = [
  '10-YX-007',
  '90-BK-999',
  '99-AZ-010',
  '77-XZ-777',
];

export const DEFAULT_UPGRADES: VehicleUpgrades = {
  engine: 1,
  suspension: 1,
  tires: 1,
  fuel: 1,
};

export interface UpgradeMetadata {
  key: UpgradeKey;
  label: string;
  shortDesc: string;
  basePrice: number;
  stepPrice: number;
}

export const UPGRADE_META: UpgradeMetadata[] = [
  {
    key: 'engine',
    label: 'Mühərrik',
    shortDesc: 'Dartı gücü və maks. sürət',
    basePrice: 200,
    stepPrice: 140,
  },
  {
    key: 'suspension',
    label: 'Asqı',
    shortDesc: 'Zərbə udma və eniş stabilliyi',
    basePrice: 180,
    stepPrice: 125,
  },
  {
    key: 'tires',
    label: 'Təkər',
    shortDesc: 'Yoxuş və palçıq tutumu',
    basePrice: 160,
    stepPrice: 115,
  },
  {
    key: 'fuel',
    label: 'Çən',
    shortDesc: 'Daha böyük benzin ehtiyatı',
    basePrice: 150,
    stepPrice: 110,
  },
];

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return 0;
  const meta = UPGRADE_META.find((u) => u.key === key);
  if (!meta) return 200;
  const stepIndex = Math.max(0, currentLevel - 1);
  return (
    Math.round(
      (meta.basePrice + stepIndex * meta.stepPrice + stepIndex * stepIndex * 18) /
        10
    ) * 10
  );
}

export const VEHICLES: VehicleDefinition[] = [
  {
    id: 'vaz07',
    name: 'Klassik 07',
    subtitle: 'Arxa ötürücü (RWD)',
    description:
      'Yüngül klassik sedan, oynaq təkər qaldırma və çevik sürətlənmə.',
    unlockCost: 0,
    drivetrainLabel: 'RWD',
    accentColor: '#F2CC60',
    swatchColor: '#E4EAF1',
    ratings: {
      speed: 72,
      torque: 68,
      stability: 60,
    },
    baseStats: {
      mass: 1180,
      inertia: 1380,
      wheelRadius: 0.38,
      rearMountX: -1.14,
      frontMountX: 1.20,
      mountY: 0.06,
      strutMin: 0.19,
      strutRest: 0.27,
      strutMax: 0.35,
      springK: 86000,
      damperBump: 7600,
      damperRebound: 12800,
      maxForwardSpeed: 16.8,
      maxReverseSpeed: 8.5,
      enginePeakForce: 22600,
      brakePeakForce: 17200,
      reversePeakForce: 11000,
      rearDriveShare: 0.86,
      frontDriveShare: 0.14,
      drivePitchArm: 0.68,
      rwdAxleReaction: 6100,
      brakePitchArm: 0.28,
      airPitchTorque: 14200,
      maxOmega: 6.3,
      gripBase: 2200,
      gripNormalFactor: 1.52,
      fuelIdleDrain: 2.75,
      fuelThrottleDrain: 5.20,
    },
  },
  {
    id: 'niva4x4',
    name: 'Dağ Nivası 4x4',
    subtitle: 'Tam ötürücü (4x4 AWD)',
    description:
      'Qısa baza, +20% güclü aşağı dövr dartısı, dik Qobustan və palçıq ustası.',
    unlockCost: 1500,
    drivetrainLabel: '4x4 AWD',
    accentColor: '#56D364',
    swatchColor: '#486F50',
    ratings: {
      speed: 74,
      torque: 94,
      stability: 82,
    },
    baseStats: {
      mass: 1290,
      inertia: 1480,
      wheelRadius: 0.42,
      rearMountX: -1.00,
      frontMountX: 1.02,
      mountY: 0.05,
      strutMin: 0.20,
      strutRest: 0.30,
      strutMax: 0.39,
      springK: 100000,
      damperBump: 9200,
      damperRebound: 15200,
      maxForwardSpeed: 17.4,
      maxReverseSpeed: 9.2,
      // Phase 3B audit boost: +20% low-speed climbing torque vs Phase 3A (25600 -> 30800 N)
      enginePeakForce: 30800,
      brakePeakForce: 19800,
      reversePeakForce: 14200,
      rearDriveShare: 0.50,
      frontDriveShare: 0.50,
      drivePitchArm: 0.42,
      rwdAxleReaction: 2900,
      brakePitchArm: 0.24,
      airPitchTorque: 13600,
      maxOmega: 6.0,
      gripBase: 3250,
      gripNormalFactor: 1.84,
      fuelIdleDrain: 2.80,
      fuelThrottleDrain: 5.30,
    },
  },
  {
    id: 'baku_taxi',
    name: 'Bənövşəyi Taksi',
    subtitle: 'Bakı London Taksisi (RWD)',
    description:
      'Ağır və ultra-sabit gövdə, yumşaq asqı, böyük benzin çəni — aşması çətin.',
    unlockCost: 2800,
    drivetrainLabel: 'TAKSİ',
    accentColor: '#C084FC',
    swatchColor: '#7B35A8',
    ratings: {
      speed: 62,
      torque: 76,
      stability: 96,
    },
    baseStats: {
      mass: 1560,
      inertia: 2350,
      wheelRadius: 0.39,
      rearMountX: -1.26,
      frontMountX: 1.28,
      mountY: 0.06,
      strutMin: 0.19,
      strutRest: 0.28,
      strutMax: 0.37,
      springK: 112000,
      damperBump: 11400,
      damperRebound: 18500,
      maxForwardSpeed: 15.6, // ~56 km/h stock, calm & composed
      maxReverseSpeed: 8.0,
      enginePeakForce: 28400,
      brakePeakForce: 22000,
      reversePeakForce: 13500,
      rearDriveShare: 0.72,
      frontDriveShare: 0.28,
      drivePitchArm: 0.30,   // Super stable, resists accidental backflips
      rwdAxleReaction: 1950,
      brakePitchArm: 0.20,
      airPitchTorque: 15500,
      maxOmega: 5.2,
      gripBase: 2850,
      gripNormalFactor: 1.66,
      // Larger default fuel tank (~34% longer endurance out of the box!)
      fuelIdleDrain: 2.02,
      fuelThrottleDrain: 3.82,
    },
  },
  {
    id: 'courier_moped',
    name: 'Kuryer Mopedi',
    subtitle: 'Yüngül Kuryer Skuteri',
    description:
      'Ultra-yüngül, ani sürətlənmə və ən rahat 360° SALTO! Kiçik benzin çəni.',
    unlockCost: 4500,
    drivetrainLabel: 'SKUTER',
    accentColor: '#FF7B54',
    swatchColor: '#FF6B4A',
    ratings: {
      speed: 92,
      torque: 80,
      stability: 48,
    },
    baseStats: {
      mass: 640,
      inertia: 540,
      wheelRadius: 0.31,
      rearMountX: -0.78,
      frontMountX: 0.82,
      mountY: 0.04,
      strutMin: 0.15,
      strutRest: 0.23,
      strutMax: 0.31,
      springK: 52000,
      damperBump: 4600,
      damperRebound: 7600,
      maxForwardSpeed: 18.2, // ~65.5 km/h stock + snappy acceleration
      maxReverseSpeed: 6.8,
      enginePeakForce: 15600, // High power-to-weight ratio (640 kg!)
      brakePeakForce: 12400,
      reversePeakForce: 6800,
      rearDriveShare: 0.92,
      frontDriveShare: 0.08,
      drivePitchArm: 0.56,
      rwdAxleReaction: 2950,
      brakePitchArm: 0.24,
      airPitchTorque: 9600,  // Lightning-fast 360° SALTO! rotations on 540 inertia
      maxOmega: 7.4,
      gripBase: 1750,
      gripNormalFactor: 1.60,
      // Smaller moped tank — rewards upgrading Çən!
      fuelIdleDrain: 3.30,
      fuelThrottleDrain: 6.25,
    },
  },
];

export function getVehicleById(id: VehicleId): VehicleDefinition {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

/**
 * Compute real physics stats from base vehicle stats + Levels 1..10 upgrades.
 */
export function computeUpgradedVehicleStats(
  vehicleId: VehicleId,
  upgrades: VehicleUpgrades
): VehicleBaseStats {
  const base = getVehicleById(vehicleId).baseStats;
  const eng = Math.max(0, Math.min(MAX_UPGRADE_LEVEL - 1, upgrades.engine - 1));
  const sus = Math.max(0, Math.min(MAX_UPGRADE_LEVEL - 1, upgrades.suspension - 1));
  const tir = Math.max(0, Math.min(MAX_UPGRADE_LEVEL - 1, upgrades.tires - 1));
  const fl = Math.max(0, Math.min(MAX_UPGRADE_LEVEL - 1, upgrades.fuel - 1));

  const engineForceMul = 1 + eng * 0.052;
  const topSpeedMul = 1 + eng * 0.042;

  const springMul = 1 + sus * 0.032;
  const damperMul = 1 + sus * 0.055;
  const suspGripBonus = sus * 0.015;

  const tireGripMul = 1 + tir * 0.065 + suspGripBonus;
  const brakeMul = 1 + tir * 0.04;

  const fuelCapacityMul = 1 + fl * 0.08;

  return {
    ...base,
    springK: Math.round(base.springK * springMul),
    damperBump: Math.round(base.damperBump * damperMul),
    damperRebound: Math.round(base.damperRebound * damperMul),
    maxForwardSpeed: Number((base.maxForwardSpeed * topSpeedMul).toFixed(2)),
    maxReverseSpeed: Number((base.maxReverseSpeed * (1 + eng * 0.025)).toFixed(2)),
    enginePeakForce: Math.round(base.enginePeakForce * engineForceMul),
    brakePeakForce: Math.round(base.brakePeakForce * brakeMul),
    reversePeakForce: Math.round(base.reversePeakForce * (1 + eng * 0.035)),
    gripBase: Math.round(base.gripBase * tireGripMul),
    gripNormalFactor: Number((base.gripNormalFactor * tireGripMul).toFixed(3)),
    fuelIdleDrain: Number((base.fuelIdleDrain / fuelCapacityMul).toFixed(3)),
    fuelThrottleDrain: Number((base.fuelThrottleDrain / fuelCapacityMul).toFixed(3)),
  };
}
