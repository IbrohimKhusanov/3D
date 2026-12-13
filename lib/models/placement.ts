import {
  findHighestMacroPeak,
  getGlacialDamInfo,
  getMountainLakeInfo,
  getRiverConfluencePoint,
  macroRiverCenterZ,
  macroTerrainHeightAt,
} from '@/lib/sim/hydrology';
import { ScenarioDefinition } from '@/lib/sim/types';

export type WorldLocationId =
  | 'usv'
  | 'dam'
  | 'lake'
  | 'lake_shore'
  | 'rescue_station'
  | 'river_sar'
  | 'river_bank_north'
  | 'river_bank_south'
  | 'confluence'
  | 'downstream_valley'
  | 'upstream_gorge'
  | 'mountain_peak'
  | 'custom';

export interface LibraryModelMeta {
  id: string;
  name: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
  updatedAt: number;
}

export interface PlacedModelInstance {
  instanceId: string;
  modelId: string;
  modelName: string;
  locationId: WorldLocationId;
  locationLabel: string;
  x: number;
  y: number;
  z: number;
  targetSizeM: number;
  scaleMultiplier: number;
  rotationDeg: number;
  replaceDam: boolean;
  replaceUsv?: boolean;
  placedAt: number;
}

export type AiPlacementAction =
  | {
      type: 'place_model';
      instance: PlacedModelInstance;
    }
  | {
      type: 'remove_model';
      instanceId?: string;
      modelId?: string;
      modelName?: string;
      removeAll?: boolean;
    }
  | {
      type: 'focus_camera';
      x: number;
      z: number;
      label: string;
    };

export interface WorldLocationPreset {
  id: Exclude<WorldLocationId, 'custom'>;
  labelUz: string;
  labelEn: string;
  defaultTargetSizeM: number;
  defaultReplaceDam: boolean;
  defaultReplaceUsv?: boolean;
  description: string;
}

export const WORLD_LOCATION_PRESETS: WorldLocationPreset[] = [
  {
    id: 'usv',
    labelUz: "USV Qutqaruv Kemasi o'rniga (Avtonom Kema)",
    labelEn: 'Autonomous Rescue USV Replacement',
    defaultTargetSizeM: 3.9,
    defaultReplaceDam: false,
    defaultReplaceUsv: true,
    description:
      "Asosiy avtonom USV kemasi o'rniga ishlaydi; to'lqin, shamol, kamera, uyg'onish izi va qutqaruv yo'lini to'liq saqlaydi.",
  },
  {
    id: 'dam',
    labelUz: "To'g'on o'rni (Muzlik ko'li chiqishi)",
    labelEn: 'Glacial Dam Site',
    defaultTargetSizeM: 380,
    defaultReplaceDam: true,
    description: "Asosiy to'g'on o'rni (-2080m); standart to'g'onni almashtiradi.",
  },
  {
    id: 'lake_shore',
    labelUz: "Muzlik ko'li qirg'og'i",
    labelEn: 'Glacial Lake Shore',
    defaultTargetSizeM: 85,
    defaultReplaceDam: false,
    description: "Muzlik ko'li shimoliy-sharqiy qirg'og'i (-2420m).",
  },
  {
    id: 'lake',
    labelUz: "Muzlik ko'li markazi (Suv yuzasi)",
    labelEn: 'Glacial Lake Surface',
    defaultTargetSizeM: 75,
    defaultReplaceDam: false,
    description: "Muzlik ko'li suv sathi markazi (-2580m).",
  },

  {
    id: 'rescue_station',
    labelUz: 'Qutqaruv stansiyasi yonida',
    labelEn: 'Near Rescue Station',
    defaultTargetSizeM: 28,
    defaultReplaceDam: false,
    description: "SAR qutqaruv bazasi yonidagi daryo bo'yi (-35m).",
  },
  {
    id: 'river_sar',
    labelUz: 'Daryo markazi (SAR hududi)',
    labelEn: 'SAR River Center',
    defaultTargetSizeM: 24,
    defaultReplaceDam: false,
    description: 'Asosiy daryo markazi (0m, 0m).',
  },
  {
    id: 'river_bank_north',
    labelUz: "Shimoliy daryo qirg'og'i",
    labelEn: 'North River Bank',
    defaultTargetSizeM: 30,
    defaultReplaceDam: false,
    description: "SAR hududi shimoliy qirg'og'i.",
  },
  {
    id: 'river_bank_south',
    labelUz: "Janubiy daryo qirg'og'i",
    labelEn: 'South River Bank',
    defaultTargetSizeM: 30,
    defaultReplaceDam: false,
    description: "SAR hududi janubiy qirg'og'i.",
  },
  {
    id: 'confluence',
    labelUz: "Daryo–Dengiz qo'shilishi (Sohil)",
    labelEn: 'River–Ocean Confluence',
    defaultTargetSizeM: 90,
    defaultReplaceDam: false,
    description: 'Daryoning dengizga quyilish sohili (+760m).',
  },
  {
    id: 'downstream_valley',
    labelUz: "Quyi vodiy qirg'og'i",
    labelEn: 'Downstream Valley Bank',
    defaultTargetSizeM: 65,
    defaultReplaceDam: false,
    description: "To'g'ondan pastdagi keng vodiy (-950m).",
  },
  {
    id: 'upstream_gorge',
    labelUz: 'Yuqori dara',
    labelEn: 'Upper Mountain Gorge',
    defaultTargetSizeM: 60,
    defaultReplaceDam: false,
    description: "To'g'ondan quyi tog' darasi (-1750m).",
  },
  {
    id: 'mountain_peak',
    labelUz: "Tog' cho'qqisi",
    labelEn: 'Alpine Summit Peak',
    defaultTargetSizeM: 120,
    defaultReplaceDam: false,
    description: "Eng baland tog' cho'qqisi hududi.",
  },
];

export interface ResolvedWorldPlacement {
  locationId: WorldLocationId;
  locationLabel: string;
  x: number;
  y: number;
  z: number;
  defaultTargetSizeM: number;
  defaultReplaceDam: boolean;
  defaultReplaceUsv: boolean;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`ʻʼ-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findLibraryModelByName<T extends Pick<LibraryModelMeta, 'id' | 'name' | 'fileName'>>(
  models: T[],
  query: string
): T | null {
  const qNorm = normalizeText(query);
  if (!qNorm || models.length === 0) return null;

  for (const m of models) {
    const mName = normalizeText(m.name);
    const mFile = normalizeText(m.fileName.replace(/\.(glb|gltf)$/i, ''));
    if (mName === qNorm || mFile === qNorm) return m;
  }

  let bestMatch: T | null = null;
  let bestScore = 0;
  const qTokens = qNorm.split(' ').filter((t) => t.length >= 2);

  for (const m of models) {
    const mName = normalizeText(m.name);
    const mFile = normalizeText(m.fileName.replace(/\.(glb|gltf)$/i, ''));
    let score = 0;

    if (mName.includes(qNorm) || qNorm.includes(mName)) score += 100;
    if (mFile.includes(qNorm) || qNorm.includes(mFile)) score += 80;

    for (const tok of qTokens) {
      if (mName.includes(tok)) score += 25;
      if (mFile.includes(tok)) score += 15;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = m;
    }
  }

  return bestScore > 0 ? bestMatch : null;
}

export function normalizeLocationId(locationInput: string): WorldLocationId {
  const n = normalizeText(locationInput);
  if (!n) return 'rescue_station';

  if (
    n === 'usv' ||
    n.includes('usv') ||
    n.includes('kema') ||
    n.includes('qayiq') ||
    n.includes('katamaran') ||
    n.includes('vessel') ||
    n.includes('boat')
  ) {
    return 'usv';
  }
  if (
    n === 'dam' ||
    n.includes('togon') ||
    n.includes('damba') ||
    n.includes('dam') ||
    n.includes('plotina')
  ) {
    return 'dam';
  }

  if (
    n === 'lake_shore' ||
    (n.includes('kol') && (n.includes('qirgo') || n.includes('sohil') || n.includes('chet'))) ||
    n.includes('lake shore')
  ) {
    return 'lake_shore';
  }
  if (n === 'lake' || n.includes('kol') || n.includes('lake') || n.includes('muzlik')) {
    return 'lake';
  }
  if (
    n === 'rescue_station' ||
    n.includes('qutqaruv') ||
    n.includes('stansiya') ||
    n.includes('baza') ||
    n.includes('rescue') ||
    n.includes('station')
  ) {
    return 'rescue_station';
  }
  if (
    n === 'confluence' ||
    n.includes('qoshilish') ||
    n.includes('dengiz') ||
    n.includes('okean') ||
    n.includes('sohil') ||
    n.includes('delta') ||
    n.includes('ocean') ||
    n.includes('confluence')
  ) {
    return 'confluence';
  }
  if (
    n === 'river_bank_north' ||
    (n.includes('shimol') && (n.includes('qirgo') || n.includes('bank') || n.includes('daryo')))
  ) {
    return 'river_bank_north';
  }
  if (
    n === 'river_bank_south' ||
    (n.includes('janub') && (n.includes('qirgo') || n.includes('bank') || n.includes('daryo')))
  ) {
    return 'river_bank_south';
  }
  if (n === 'downstream_valley' || n.includes('quyi') || n.includes('vodiy') || n.includes('valley')) {
    return 'downstream_valley';
  }
  if (n === 'upstream_gorge' || n.includes('yuqori') || n.includes('dara') || n.includes('gorge')) {
    return 'upstream_gorge';
  }
  if (n === 'mountain_peak' || n.includes('choqqi') || n.includes('tog') || n.includes('peak')) {
    return 'mountain_peak';
  }
  if (n === 'river_sar' || n.includes('daryo') || n.includes('river') || n.includes('markaz')) {
    return 'river_sar';
  }
  if (n === 'custom') return 'custom';
  return 'rescue_station';
}

export function resolveWorldPlacement(
  locationInput: string,
  scenario: ScenarioDefinition,
  customCoords?: { x?: number; z?: number; y?: number }
): ResolvedWorldPlacement {
  const hasCustomXZ =
    typeof customCoords?.x === 'number' &&
    Number.isFinite(customCoords.x) &&
    typeof customCoords?.z === 'number' &&
    Number.isFinite(customCoords.z);

  const locationId: WorldLocationId =
    locationInput === 'custom' || (hasCustomXZ && !locationInput)
      ? 'custom'
      : normalizeLocationId(locationInput);

  const damInfo = getGlacialDamInfo(scenario);
  const lakeInfo = getMountainLakeInfo(scenario);
  const confluence = getRiverConfluencePoint(scenario);
  const highestPeak = findHighestMacroPeak(scenario);

  if (locationId === 'custom' && hasCustomXZ) {
    const cx = customCoords!.x!;
    const cz = customCoords!.z!;
    const groundY = macroTerrainHeightAt(cx, cz, scenario);
    const y =
      typeof customCoords?.y === 'number' && Number.isFinite(customCoords.y)
        ? customCoords.y
        : Math.max(0, groundY);
    return {
      locationId: 'custom',
      locationLabel: `Maxsus nuqta (${Math.round(cx)}m, ${Math.round(cz)}m)`,
      x: cx,
      y,
      z: cz,
      defaultTargetSizeM: 35,
      defaultReplaceDam: false,
      defaultReplaceUsv: false,
    };
  }

  switch (locationId) {
    case 'usv': {
      return {
        locationId: 'usv',
        locationLabel: "Avtonom USV kemasi o'rnida",
        x: scenario.usvStart.x,
        y: 0,
        z: scenario.usvStart.z,
        defaultTargetSizeM: 3.9,
        defaultReplaceDam: false,
        defaultReplaceUsv: true,
      };
    }
    case 'dam': {
      return {
        locationId: 'dam',
        locationLabel: "To'g'on o'rni",
        x: damInfo.x,
        y: damInfo.baseBedY,
        z: damInfo.z,
        defaultTargetSizeM: damInfo.widthM,
        defaultReplaceDam: true,
        defaultReplaceUsv: false,
      };
    }
    case 'lake': {
      return {
        locationId: 'lake',
        locationLabel: "Muzlik ko'li (Suv yuzasi)",
        x: lakeInfo.centerX,
        y: lakeInfo.surfaceY,
        z: lakeInfo.centerZ,
        defaultTargetSizeM: 75,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'lake_shore': {
      const lx = lakeInfo.centerX + 160;
      const lz = lakeInfo.centerZ - 210;
      const y = Math.max(lakeInfo.surfaceY, macroTerrainHeightAt(lx, lz, scenario));
      return {
        locationId: 'lake_shore',
        locationLabel: "Muzlik ko'li qirg'og'i",
        x: lx,
        y,
        z: lz,
        defaultTargetSizeM: 85,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }

    case 'rescue_station': {
      const rx = -22;
      const rz = scenario.riverHalfWidth + 14;
      const y = Math.max(0.4, macroTerrainHeightAt(rx, rz, scenario));
      return {
        locationId: 'rescue_station',
        locationLabel: 'Qutqaruv stansiyasi yonida',
        x: rx,
        y,
        z: rz,
        defaultTargetSizeM: 28,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'river_bank_north': {
      const rx = -10;
      const rz = macroRiverCenterZ(rx, scenario.id) - (scenario.riverHalfWidth + 12);
      const y = Math.max(0.4, macroTerrainHeightAt(rx, rz, scenario));
      return {
        locationId: 'river_bank_north',
        locationLabel: "Shimoliy daryo qirg'og'i",
        x: rx,
        y,
        z: rz,
        defaultTargetSizeM: 30,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'river_bank_south': {
      const rx = 14;
      const rz = macroRiverCenterZ(rx, scenario.id) + (scenario.riverHalfWidth + 12);
      const y = Math.max(0.4, macroTerrainHeightAt(rx, rz, scenario));
      return {
        locationId: 'river_bank_south',
        locationLabel: "Janubiy daryo qirg'og'i",
        x: rx,
        y,
        z: rz,
        defaultTargetSizeM: 30,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'confluence': {
      const cx = confluence.coastX - 30;
      const cz = confluence.z + Math.min(80, confluence.estuaryHalfWidthM * 0.45);
      const y = Math.max(0.2, macroTerrainHeightAt(cx, cz, scenario));
      return {
        locationId: 'confluence',
        locationLabel: "Daryo–Dengiz qo'shilishi",
        x: cx,
        y,
        z: cz,
        defaultTargetSizeM: 90,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'downstream_valley': {
      const dx = -950;
      const dz = macroRiverCenterZ(dx, scenario.id) - 75;
      const y = Math.max(0, macroTerrainHeightAt(dx, dz, scenario));
      return {
        locationId: 'downstream_valley',
        locationLabel: "Quyi vodiy qirg'og'i",
        x: dx,
        y,
        z: dz,
        defaultTargetSizeM: 65,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'upstream_gorge': {
      const ux = -1750;
      const uz = macroRiverCenterZ(ux, scenario.id) + 85;
      const y = Math.max(0, macroTerrainHeightAt(ux, uz, scenario));
      return {
        locationId: 'upstream_gorge',
        locationLabel: 'Yuqori dara',
        x: ux,
        y,
        z: uz,
        defaultTargetSizeM: 60,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'mountain_peak': {
      const px = highestPeak.x;
      const pz = highestPeak.z;
      const y = Math.max(0, macroTerrainHeightAt(px, pz, scenario));
      return {
        locationId: 'mountain_peak',
        locationLabel: "Tog' cho'qqisi",
        x: px,
        y,
        z: pz,
        defaultTargetSizeM: 120,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
    case 'river_sar':
    default: {
      const rx = 0;
      const rz = macroRiverCenterZ(rx, scenario.id);
      return {
        locationId: 'river_sar',
        locationLabel: 'Daryo markazi (SAR)',
        x: rx,
        y: 0,
        z: rz,
        defaultTargetSizeM: 24,
        defaultReplaceDam: false,
        defaultReplaceUsv: false,
      };
    }
  }
}

export interface BoundingBoxSummary {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export interface ComputedTransform {
  uniformScale: number;
  positionX: number;
  positionY: number;
  positionZ: number;
  rotationYRad: number;
}

export function computeModelPlacementTransform(
  bbox: BoundingBoxSummary,
  targetSizeM: number,
  anchorPos: { x: number; y: number; z: number },
  scaleMultiplier = 1,
  rotationDeg = 0
): ComputedTransform {
  const sizeX = Math.max(1e-4, bbox.maxX - bbox.minX);
  const sizeY = Math.max(1e-4, bbox.maxY - bbox.minY);
  const sizeZ = Math.max(1e-4, bbox.maxZ - bbox.minZ);
  const maxSpan = Math.max(sizeX, sizeY, sizeZ);

  const clampedTarget = Math.max(1, targetSizeM) * Math.max(0.1, Math.min(20, scaleMultiplier));
  const uniformScale = clampedTarget / maxSpan;

  const centerX = (bbox.minX + bbox.maxX) * 0.5;
  const centerZ = (bbox.minZ + bbox.maxZ) * 0.5;
  const rotationYRad = (rotationDeg * Math.PI) / 180;

  const cosR = Math.cos(rotationYRad);
  const sinR = Math.sin(rotationYRad);
  const offsetX = centerX * uniformScale;
  const offsetZ = centerZ * uniformScale;
  const rotatedCenterX = offsetX * cosR + offsetZ * sinR;
  const rotatedCenterZ = -offsetX * sinR + offsetZ * cosR;

  return {
    uniformScale,
    positionX: anchorPos.x - rotatedCenterX,
    positionY: anchorPos.y - bbox.minY * uniformScale,
    positionZ: anchorPos.z - rotatedCenterZ,
    rotationYRad,
  };
}
