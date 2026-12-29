import type { CargoType, MapId, TourStageId } from '../types/game';

export interface RegionalCargoDefinition {
  id: CargoType;
  name: string;
  shortName: string;
  emoji: string;
  payoutMultiplier: number;
  badgeText: string;
  accentColor: string;
}

export const REGIONAL_CARGOS: readonly RegionalCargoDefinition[] = [
  {
    id: 'watermelon',
    name: 'Sabirabad Qarpızı',
    shortName: 'Qarpız',
    emoji: '🍉',
    payoutMultiplier: 1.0,
    badgeText: '1.0×',
    accentColor: '#4ADE80',
  },
  {
    id: 'pomegranate',
    name: 'Göyçay Narı',
    shortName: 'Nar',
    emoji: '🔴',
    payoutMultiplier: 1.5,
    badgeText: '1.5×',
    accentColor: '#FB7185',
  },
  {
    id: 'novruz_xonca',
    name: 'Novruz Xonçası',
    shortName: 'Xonça',
    emoji: '🌿',
    payoutMultiplier: 3.0,
    badgeText: '3.0× VIP',
    accentColor: '#FDE047',
  },
] as const;

export function getRegionalCargoDef(
  cargoType?: CargoType
): RegionalCargoDefinition {
  return (
    REGIONAL_CARGOS.find((c) => c.id === cargoType) ?? REGIONAL_CARGOS[0]
  );
}

export interface TourStageDefinition {
  id: TourStageId;
  order: number;
  title: string;
  mapId: MapId;
  unlockStars: number;
  starTargets: [number, number, number];
}

export const TOUR_STAGES: readonly TourStageDefinition[] = [
  {
    id: 'tour_absheron',
    order: 1,
    title: 'Abşeron & Bakı Sahili',
    mapId: 'map_bulvar',
    unlockStars: 0,
    starTargets: [400, 800, 1200],
  },
  {
    id: 'tour_lenkeran',
    order: 2,
    title: 'Lənkəran Yaşıl Meşəsi',
    mapId: 'map_lenkeran',
    unlockStars: 2,
    starTargets: [450, 900, 1400],
  },
  {
    id: 'tour_gobustan',
    order: 3,
    title: 'Qobustan Böyük Yoxuş',
    mapId: 'map_gobustan',
    unlockStars: 5,
    starTargets: [500, 1000, 1500],
  },
  {
    id: 'tour_sheki',
    order: 4,
    title: 'Şəki & Lahıc Daş Yolu',
    mapId: 'map_sheki',
    unlockStars: 8,
    starTargets: [550, 1100, 1600],
  },
  {
    id: 'tour_xinaliq',
    order: 5,
    title: 'Şahdağ & Xınalıq Zirvəsi',
    mapId: 'map_xinaliq',
    unlockStars: 11,
    starTargets: [600, 1200, 1800],
  },
] as const;

export interface TourMilestoneChest {
  starsRequired: number;
  coins: number;
  blackGold: number;
}

export const TOUR_MILESTONE_CHESTS: readonly TourMilestoneChest[] = [
  { starsRequired: 3, coins: 750, blackGold: 3 },
  { starsRequired: 9, coins: 1800, blackGold: 6 },
  { starsRequired: 15, coins: 4000, blackGold: 15 },
] as const;

export function getTourStageById(
  id: TourStageId
): TourStageDefinition | undefined {
  return TOUR_STAGES.find((s) => s.id === id);
}

export function computeEarnedTourStars(
  stage: TourStageDefinition,
  distanceMeters: number
): number {
  const [s1, s2, s3] = stage.starTargets;
  if (distanceMeters >= s3) return 3;
  if (distanceMeters >= s2) return 2;
  if (distanceMeters >= s1) return 1;
  return 0;
}

export function getTotalTourStars(
  tourStarsByStage: Record<string, number> | undefined
): number {
  if (!tourStarsByStage) return 0;
  let total = 0;
  for (const st of TOUR_STAGES) {
    const v = tourStarsByStage[st.id] ?? 0;
    total += Math.max(0, Math.min(3, Math.floor(v)));
  }
  return total;
}
