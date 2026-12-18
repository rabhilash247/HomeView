/**
 * Deterministic seeded layout for the 3D Colony.
 * All coordinates in metres: x east-west, z north-south, y up; origin at colony centre.
 */

import type {
  EvStationSpec,
  HedgePlacement,
  HouseSpec,
  PoleSpec,
  PylonSpec,
  SubstationSpec,
  TreePlacement,
  TreeSpecies,
} from './types';

export const COLONY_BOUNDS = {
  slabWidth: 176,
  slabDepth: 96,
  cornerRadius: 3,
  halfW: 88,
  halfD: 48,
  roadWidth: 10, // z = -5..5
  footpathWidth: 2, // z = -7..-5 and 5..7
  wallHeight: 1.8,
  plotWidth: 26,
  plotDepth: 27,
  northRowZ: -20.5,
  southRowZ: 20.5,
  plotXs: [-65, -39, -13, 13, 39, 65] as const,
};

/** Deterministic mulberry32 PRNG */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Solar panel count from house kWp: 1 panel per 0.4 kWp, min 6, max 24. */
export function computePanelCount(solarKwp: number): number {
  return Math.max(6, Math.min(24, Math.round(solarKwp / 0.4)));
}

export interface ColonyLayout {
  houses: HouseSpec[];
  evStations: EvStationSpec[];
  substation: SubstationSpec;
  poles: PoleSpec[];
  pylons: PylonSpec[];
  trees: TreePlacement[];
  hedges: HedgePlacement[];
  gateCenter: { x: number; z: number };
}

const HOUSE_FOOTPRINTS = {
  A: { w: 13, d: 10, h: 6.5 },
  B: { w: 14, d: 11, h: 3.6 },
  C: { w: 12, d: 10, h: 6.2 },
  D: { w: 15, d: 11, h: 4.8 },
} as const;

const WALL_PALETTE = ['#e7e1d5', '#dcd7ce', '#e4ddd0', '#cfd4da', '#eae5dc', '#d5d0c7'] as const;
const CAR_COLORS = ['#d1d5db', '#475569', '#94a3b8', '#b91c1c', '#1d4ed8'] as const;

function buildPoles(): PoleSpec[] {
  const xs = [-78, -52, -26, 0, 26, 52, 78];
  const poles: PoleSpec[] = [];
  xs.forEach((x, idx) => {
    poles.push({
      id: `pole-n-${idx}`,
      x,
      z: -8.2,
      side: 'north',
      height: 11,
      hasStreetLight: idx % 2 === 0,
    });
    poles.push({
      id: `pole-s-${idx}`,
      x,
      z: 8.2,
      side: 'south',
      height: 11,
      hasStreetLight: idx % 2 === 1,
    });
  });
  return poles;
}

function findNearestPoleId(poles: PoleSpec[], x: number, side: 'north' | 'south'): string {
  let best = poles[0]!;
  let bestDist = Infinity;
  for (const p of poles) {
    if (p.side !== side) continue;
    const d = Math.abs(p.x - x);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best.id;
}

export function buildColonyLayout(seed = 202604): ColonyLayout {
  const rng = createSeededRng(seed);
  const poles = buildPoles();

  const substation: SubstationSpec = {
    id: 'grid',
    name: 'Transformer / Grid',
    plotCenter: { x: -65, z: COLONY_BOUNDS.northRowZ },
    plotWidth: COLONY_BOUNDS.plotWidth,
    plotDepth: COLONY_BOUNDS.plotDepth,
    terminalPos: { x: -65, y: 3.4, z: -13.5 },
    nearestPoleId: findNearestPoleId(poles, -65, 'north'),
  };

  const evStations: EvStationSpec[] = [
    {
      id: 'ev-a',
      stationKey: 'station_maple',
      name: 'EV Station Maple',
      row: 'north',
      plotCenter: { x: 65, z: COLONY_BOUNDS.northRowZ },
      plotWidth: COLONY_BOUNDS.plotWidth,
      plotDepth: COLONY_BOUNDS.plotDepth,
      cabinetPos: { x: 58.5, y: 2.0, z: -12.5 },
      nearestPoleId: findNearestPoleId(poles, 65, 'north'),
    },
    {
      id: 'ev-b',
      stationKey: 'station_palm',
      name: 'EV Station Palm',
      row: 'south',
      plotCenter: { x: -65, z: COLONY_BOUNDS.southRowZ },
      plotWidth: COLONY_BOUNDS.plotWidth,
      plotDepth: COLONY_BOUNDS.plotDepth,
      cabinetPos: { x: -58.5, y: 2.0, z: 12.5 },
      nearestPoleId: findNearestPoleId(poles, -65, 'south'),
    },
  ];

  const rawHouses: Array<{
    id: HouseSpec['id'];
    houseNumber: number;
    sunCircleHomeId: string;
    neighbourId: string | null;
    defaultName: string;
    isMyHouse: boolean;
    style: HouseSpec['style'];
    row: 'north' | 'south';
    x: number;
    solarKwp: number;
    roofColor: string;
    roofKind: HouseSpec['roofKind'];
    hasEvCharger: boolean;
    hasCar: boolean;
  }> = [
    // North row: x = -39 House 1 (Ganesh), x = -13 House 2 (Rehan), x = 13 House 3 (My House), x = 39 House 4 (Rahat)
    {
      id: 'house-1',
      houseNumber: 1,
      sunCircleHomeId: 'maple_1',
      neighbourId: 'n_ganesh',
      defaultName: 'Ganesh (House 1)',
      isMyHouse: false,
      style: 'A',
      row: 'north',
      x: -39,
      solarKwp: 6.0,
      roofColor: '#b5503c',
      roofKind: 'tile',
      hasEvCharger: false,
      hasCar: true,
    },
    {
      id: 'house-2',
      houseNumber: 2,
      sunCircleHomeId: 'maple_2',
      neighbourId: 'n_rehan',
      defaultName: 'Rehan (House 2)',
      isMyHouse: false,
      style: 'B',
      row: 'north',
      x: -13,
      solarKwp: 3.0,
      roofColor: '#3e4650',
      roofKind: 'slate',
      hasEvCharger: true,
      hasCar: true,
    },
    {
      id: 'house-3',
      houseNumber: 3,
      sunCircleHomeId: 'maple_3',
      neighbourId: null,
      defaultName: 'My House',
      isMyHouse: true,
      style: 'C',
      row: 'north',
      x: 13,
      solarKwp: 4.5,
      roofColor: '#bfc3c8',
      roofKind: 'concrete',
      hasEvCharger: true,
      hasCar: true,
    },
    {
      id: 'house-4',
      houseNumber: 4,
      sunCircleHomeId: 'palm_1',
      neighbourId: 'n_rahat',
      defaultName: 'Rahat (House 4)',
      isMyHouse: false,
      style: 'D',
      row: 'north',
      x: 39,
      solarKwp: 5.0,
      roofColor: '#7a5a45',
      roofKind: 'brown',
      hasEvCharger: true,
      hasCar: false,
    },
    // South row: x = -39 House 5 (Sushanth), x = -13 House 6 (Ram Charan), x = 13 House 7 (Sunny), x = 39 House 8 (Venu)
    {
      id: 'house-5',
      houseNumber: 5,
      sunCircleHomeId: 'palm_2',
      neighbourId: 'n_sushanth',
      defaultName: 'Sushanth (House 5)',
      isMyHouse: false,
      style: 'C',
      row: 'south',
      x: -39,
      solarKwp: 2.5,
      roofColor: '#bfc3c8',
      roofKind: 'concrete',
      hasEvCharger: false,
      hasCar: false,
    },
    {
      id: 'house-6',
      houseNumber: 6,
      sunCircleHomeId: 'palm_3',
      neighbourId: 'n_pavani',
      defaultName: 'Ram Charan (House 6)',
      isMyHouse: false,
      style: 'A',
      row: 'south',
      x: -13,
      solarKwp: 4.0,
      roofColor: '#b5503c',
      roofKind: 'tile',
      hasEvCharger: false,
      hasCar: true,
    },
    {
      id: 'house-7',
      houseNumber: 7,
      sunCircleHomeId: 'house_7',
      neighbourId: 'n_sunny',
      defaultName: 'Sunny (House 7)',
      isMyHouse: false,
      style: 'D',
      row: 'south',
      x: 13,
      solarKwp: 3.6,
      roofColor: '#7a5a45',
      roofKind: 'brown',
      hasEvCharger: true,
      hasCar: false,
    },
    {
      id: 'house-8',
      houseNumber: 8,
      sunCircleHomeId: 'house_8',
      neighbourId: 'n_venu',
      defaultName: 'Venu (House 8)',
      isMyHouse: false,
      style: 'B',
      row: 'south',
      x: 39,
      solarKwp: 3.2,
      roofColor: '#3e4650',
      roofKind: 'slate',
      hasEvCharger: false,
      hasCar: true,
    },
  ];

  const houses: HouseSpec[] = rawHouses.map((h, i) => {
    const plotZ = h.row === 'north' ? COLONY_BOUNDS.northRowZ : COLONY_BOUNDS.southRowZ;
    const frontWallZ = h.row === 'north' ? -7.6 : 7.6;
    return {
      id: h.id,
      houseNumber: h.houseNumber,
      sunCircleHomeId: h.sunCircleHomeId,
      neighbourId: h.neighbourId,
      defaultName: h.defaultName,
      isMyHouse: h.isMyHouse,
      style: h.style,
      row: h.row,
      plotCenter: { x: h.x, z: plotZ },
      plotWidth: COLONY_BOUNDS.plotWidth,
      plotDepth: COLONY_BOUNDS.plotDepth,
      footprint: { ...HOUSE_FOOTPRINTS[h.style] },
      wallColor: WALL_PALETTE[i % WALL_PALETTE.length] ?? '#e7e1d5',
      roofColor: h.roofColor,
      roofKind: h.roofKind,
      solarKwp: h.solarKwp,
      panelCount: computePanelCount(h.solarKwp),
      hasCar: h.hasCar,
      carColor: CAR_COLORS[i % CAR_COLORS.length] ?? '#d1d5db',
      hasEvCharger: h.hasEvCharger,
      connectionBoxPos: { x: h.x + 6.5, y: 1.5, z: frontWallZ },
      nearestPoleId: findNearestPoleId(poles, h.x, h.row),
    };
  });

  const pylons: PylonSpec[] = [
    { id: 'pylon-1', x: -112, z: -20, height: 22 },
    { id: 'pylon-2', x: -140, z: -20, height: 22 },
  ];

  // Build occupied rectangles so trees never overlap houses, driveways, EV stations, substation, or road
  const exclusionBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [
    // Road + footpaths + pole strip
    { minX: -90, maxX: 90, minZ: -9.5, maxZ: 9.5 },
    // Substation
    { minX: -77, maxX: -53, minZ: -33, maxZ: -9 },
    // EV Stations
    { minX: 53, maxX: 77, minZ: -33, maxZ: -9 },
    { minX: -77, maxX: -53, minZ: 9, maxZ: 33 },
    // Community Park beside House 8 (south-east plot x=65, z=20.5)
    { minX: 53, maxX: 77, minZ: 9, maxZ: 33 },
    // Gate driveway
    { minX: 58, maxX: 72, minZ: 33, maxZ: 48 },
  ];

  for (const h of houses) {
    const hw = 11.8;
    const hd = 11.8;
    exclusionBoxes.push({
      minX: h.plotCenter.x - hw,
      maxX: h.plotCenter.x + hw,
      minZ: h.plotCenter.z - hd,
      maxZ: h.plotCenter.z + hd,
    });
    // Driveway strip from house to road
    const driveZMin = h.row === 'north' ? h.plotCenter.z : 7;
    const driveZMax = h.row === 'north' ? -7 : h.plotCenter.z;
    exclusionBoxes.push({
      minX: h.plotCenter.x + 1.5,
      maxX: h.plotCenter.x + 8.0,
      minZ: driveZMin,
      maxZ: driveZMax,
    });
  }

  const isClear = (x: number, z: number) =>
    !exclusionBoxes.some((b) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);

  const pickSpecies = (): TreeSpecies => {
    const r = rng();
    if (r < 0.52) return 'broadleaf';
    if (r < 0.78) return 'palm';
    return 'ornamental';
  };

  const trees: TreePlacement[] = [];

  // 1. Two avenue rows along the road (just behind pole line)
  for (let x = -80; x <= 80; x += 8) {
    for (const z of [-10.2, 10.2]) {
      if (Math.abs(x - 65) < 7 && z > 0) continue; // gate entrance
      if (isClear(x, z)) {
        trees.push({
          x: Number((x + (rng() - 0.5) * 0.8).toFixed(2)),
          z: Number((z + (rng() - 0.5) * 0.4).toFixed(2)),
          scale: Number((0.85 + rng() * 0.35).toFixed(2)),
          rotationY: Number((rng() * Math.PI * 2).toFixed(2)),
          species: rng() < 0.4 ? 'palm' : 'broadleaf',
        });
      }
    }
  }

  // 2. Perimeter trees inside the boundary wall
  for (let x = -83; x <= 83; x += 5.5) {
    for (const z of [-44.5, 44.5]) {
      if (Math.abs(x - 65) < 9 && z > 0) continue;
      trees.push({
        x: Number((x + (rng() - 0.5) * 1.6).toFixed(2)),
        z: Number((z + (rng() - 0.5) * 1.4).toFixed(2)),
        scale: Number((0.9 + rng() * 0.45).toFixed(2)),
        rotationY: Number((rng() * Math.PI * 2).toFixed(2)),
        species: pickSpecies(),
      });
    }
  }
  for (let z = -40; z <= 40; z += 5.5) {
    if (Math.abs(z) < 9.5) continue;
    for (const x of [-84.2, 84.2]) {
      trees.push({
        x: Number((x + (rng() - 0.5) * 1.2).toFixed(2)),
        z: Number((z + (rng() - 0.5) * 1.5).toFixed(2)),
        scale: Number((0.85 + rng() * 0.45).toFixed(2)),
        rotationY: Number((rng() * Math.PI * 2).toFixed(2)),
        species: pickSpecies(),
      });
    }
  }

  // 3. Plot trees (2 to 4 per house plot + community garden at south x=65)
  for (const h of houses) {
    const count = 2 + Math.floor(rng() * 3);
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < 28) {
      attempts++;
      const tx = h.plotCenter.x + (rng() - 0.5) * (h.plotWidth - 4);
      const tz = h.plotCenter.z + (rng() - 0.5) * (h.plotDepth - 4);
      if (isClear(tx, tz)) {
        trees.push({
          x: Number(tx.toFixed(2)),
          z: Number(tz.toFixed(2)),
          scale: Number((0.75 + rng() * 0.4).toFixed(2)),
          rotationY: Number((rng() * Math.PI * 2).toFixed(2)),
          species: pickSpecies(),
        });
        placed++;
      }
    }
  }

  // 4. Fill remaining green strips up to ~280 total trees
  let safety = 0;
  while (trees.length < 280 && safety < 1400) {
    safety++;
    const tx = (rng() - 0.5) * (COLONY_BOUNDS.slabWidth - 10);
    const tz = (rng() - 0.5) * (COLONY_BOUNDS.slabDepth - 10);
    if (isClear(tx, tz)) {
      trees.push({
        x: Number(tx.toFixed(2)),
        z: Number(tz.toFixed(2)),
        scale: Number((0.7 + rng() * 0.55).toFixed(2)),
        rotationY: Number((rng() * Math.PI * 2).toFixed(2)),
        species: pickSpecies(),
      });
    }
  }

  // Hedges inside boundary walls + plot front hedges
  const hedges: HedgePlacement[] = [
    { x: 0, y: 0.6, z: -46.2, w: 170, h: 1.2, d: 1.2 },
    { x: -18, y: 0.6, z: 46.2, w: 134, h: 1.2, d: 1.2 },
    { x: 78, y: 0.6, z: 46.2, w: 14, h: 1.2, d: 1.2 },
    { x: -86.2, y: 0.6, z: -27, w: 1.2, h: 1.2, d: 38 },
    { x: -86.2, y: 0.6, z: 27, w: 1.2, h: 1.2, d: 38 },
    { x: 86.2, y: 0.6, z: -27, w: 1.2, h: 1.2, d: 38 },
    { x: 86.2, y: 0.6, z: 27, w: 1.2, h: 1.2, d: 38 },
  ];

  for (const h of houses) {
    const zFront = h.row === 'north' ? -7.8 : 7.8;
    hedges.push({
      x: h.plotCenter.x - 4.5,
      y: 0.5,
      z: zFront,
      w: 13,
      h: 1.0,
      d: 0.8,
    });
  }

  return {
    houses,
    evStations,
    substation,
    poles,
    pylons,
    trees,
    hedges,
    gateCenter: { x: 65, z: 46.8 },
  };
}

export const DEFAULT_COLONY_LAYOUT: ColonyLayout = buildColonyLayout(202604);
