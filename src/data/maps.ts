import type { MapDefinition, MapId } from '../types/game';

export const MAPS: MapDefinition[] = [
  {
    id: 'dagustu_park',
    name: 'Dağüstü Park',
    subtitle: 'Bakı qürubu · Alov Qüllələri',
    description: 'Qürub rənglərində klassik Bakı yoxuşları, balanslı təpələr və dik dırmanışlar.',
    unlockCost: 0,
    accentColor: '#EFB069',
    hasXezriWind: false,
  },
  {
    id: 'baku_bulvar',
    name: 'Bakı Bulvarı (Xəzri)',
    subtitle: 'Xəzər sahili · Xəzri küləyi',
    description: 'Gündüz Xəzər sahili, rəvan bulvar təpələri və dövri Xəzri küləyi zərbələri.',
    unlockCost: 1200,
    accentColor: '#58A6FF',
    hasXezriWind: true,
  },
];

export function getMapById(id: MapId): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
