import type { MapDefinition, MapId } from '../types/game';

export const MAPS: MapDefinition[] = [
  {
    id: 'dagustu_park',
    name: 'Dağüstü Park',
    subtitle: 'Bakı qürubu · Alov Qüllələri',
    description:
      'Qürub rənglərində klassik Bakı yoxuşları, balanslı təpələr və dik dırmanışlar.',
    unlockCost: 0,
    accentColor: '#EFB069',
    badgeText: 'QÜRUB',
    hasXezriWind: false,
    hasMudPatches: false,
  },
  {
    id: 'baku_bulvar',
    name: 'Bakı Bulvarı (Xəzri)',
    subtitle: 'Xəzər sahili · Xəzri və Yatmış polis',
    description:
      'Gündüz sahil yolu, yatmış polis tramplinləri və havada güclənən Xəzri küləyi.',
    unlockCost: 1200,
    accentColor: '#58A6FF',
    badgeText: 'XƏZRİ',
    hasXezriWind: true,
    hasMudPatches: false,
  },
  {
    id: 'iceriseher',
    name: 'İçərişəhər',
    subtitle: 'Qala divarları · Daş döşəmə',
    description:
      'Qız Qalası və qala divarları fonunda daş döşəməli küçələr (Asqı yüksəltməsi vacibdir).',
    unlockCost: 2500,
    accentColor: '#E8B87D',
    badgeText: 'DAŞ YOL',
    hasXezriWind: false,
    hasMudPatches: false,
  },
  {
    id: 'qobustan',
    name: 'Qobustan',
    subtitle: 'Qayaüstü rəsmlər · Palçıq vulkanları',
    description:
      'Dik qayalı yoxuşlar və sürüşkən palçıq zolaqları (Təkər və 4x4 Niva üstünlüyü).',
    unlockCost: 4000,
    accentColor: '#E07A5F',
    badgeText: 'PALÇIQ',
    hasXezriWind: false,
    hasMudPatches: true,
  },
];

export function getMapById(id: MapId): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
