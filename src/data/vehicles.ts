import type {
  UpgradeKey,
  VehicleBaseStats,
  VehicleDefinition,
  VehicleId,
  VehicleUpgrades,
} from '../types/game';

export const MAX_UPGRADE_LEVEL = 10;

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

/**
 * Fair, non-grindy coin pricing starting at 150-250 coins and scaling smoothly up to Lv 10.
 */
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
    shortDesc: 'Yoxuş tutumu və sürüşmə azalması',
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
  // Smooth quadratic-assisted curve: ~150..200 at Lv1->2, ~2400 at Lv9->10
  return Math.round(
    (meta.basePrice + stepIndex * meta.stepPrice + stepIndex * stepIndex * 18) / 10
  ) * 10;
}

export const VEHICLES: VehicleDefinition[] = [
  {
    id: 'vaz07',
    name: 'Klassik 07',
    subtitle: 'Arxa ötürücü (RWD)',
    description: 'Yüngül klassik sedan, oynaq təkər qaldırma və çevik sürətlənmə.',
    unlockCost: 0,
    drivetrainLabel: 'RWD',
    accentColor: '#F2CC60',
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
      maxForwardSpeed: 16.8,   // ~60.5 km/h stock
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
      // Phase 3A ~2.5x fuel tension: drops to ~20-35% between 135-165m canisters on Lv1
      fuelIdleDrain: 2.75,
      fuelThrottleDrain: 5.20,
    },
  },
  {
    id: 'niva4x4',
    name: 'Dağ Nivası 4x4',
    subtitle: 'Tam ötürücü (4x4 AWD)',
    description: 'Qısa baza, hər iki oxda 4x4 dartı, dik yoxuşlarda yüksək tutum və stabillik.',
    unlockCost: 1500,
    drivetrainLabel: '4x4 AWD',
    accentColor: '#56D364',
    baseStats: {
      mass: 1290,
      inertia: 1460,
      wheelRadius: 0.42,
      rearMountX: -1.00,       // Shorter off-road wheelbase
      frontMountX: 1.02,
      mountY: 0.05,
      strutMin: 0.20,          // Hard fender stop for taller 4x4 tires
      strutRest: 0.30,
      strutMax: 0.39,
      springK: 98000,
      damperBump: 9000,
      damperRebound: 14800,
      maxForwardSpeed: 17.5,   // ~63 km/h stock with stronger climb traction
      maxReverseSpeed: 9.0,
      enginePeakForce: 25600,
      brakePeakForce: 19400,
      reversePeakForce: 12600,
      rearDriveShare: 0.50,    // True 50/50 AWD power split!
      frontDriveShare: 0.50,
      drivePitchArm: 0.44,     // Planted climbing posture, still able to pop wheelies on steep crests
      rwdAxleReaction: 3100,
      brakePitchArm: 0.24,
      airPitchTorque: 13600,
      maxOmega: 6.0,
      gripBase: 2950,
      gripNormalFactor: 1.76,
      fuelIdleDrain: 2.80,
      fuelThrottleDrain: 5.30,
    },
  },
];

export function getVehicleById(id: VehicleId): VehicleDefinition {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

/**
 * Compute real physics stats from base vehicle stats + Levels 1..10 upgrades.
 * Every upgrade level produces a tangible gameplay difference in the simulation.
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

  // Engine (Mühərrik): +5.2% peak force & +4.2% top speed per level (up to ~84 km/h at Lv10)
  const engineForceMul = 1 + eng * 0.052;
  const topSpeedMul = 1 + eng * 0.042;

  // Suspension (Asqı): firmer progressive control + cleaner shock absorption & landing stability
  const springMul = 1 + sus * 0.032;
  const damperMul = 1 + sus * 0.055;
  const suspGripBonus = sus * 0.015;

  // Tires (Təkər): stronger hill traction & shorter braking distance
  const tireGripMul = 1 + tir * 0.065 + suspGripBonus;
  const brakeMul = 1 + tir * 0.04;

  // Fuel Tank (Çən): up to +72% effective fuel capacity (slower % drain rate) at Lv10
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
