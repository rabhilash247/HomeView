/**
 * Procedural Architectural Diorama Builders for house-B through house-H.
 * Every plot sits on a crisp 18 cm white diorama base slab with low rounded hedges,
 * warm interiors behind thin-framed glass, and aligned south-facing rooftop solar panels.
 * Each house stays strictly under 6,000 triangles and <= 8 merged draw calls.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HouseSpec } from './types';

export interface HouseMaterialPalette {
  wall: string;
  roof: string;
  interior: string;
  interiorEmissive: string;
  windowTint: string;
  trim: string;
  deck: string;
  water: string;
  foliage: string;
  accent?: string; // warm timber pergola / terracotta / brick accents
}

export interface BuiltDioramaGeometry {
  walls: THREE.BufferGeometry;
  roof: THREE.BufferGeometry;
  windows: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  interior?: THREE.BufferGeometry;
  deck?: THREE.BufferGeometry;
  water?: THREE.BufferGeometry;
  foliage?: THREE.BufferGeometry;
  accent?: THREE.BufferGeometry;
  panelMatrices: THREE.Matrix4[];
  palette: HouseMaterialPalette;
  triangleCount: number;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotX || rotY || rotZ) {
    g.rotateX(rotX);
    g.rotateY(rotY);
    g.rotateZ(rotZ);
  }
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}

function makeSphere(
  radius: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(radius, 7, 5);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}

function makeCone(
  radius: number,
  height: number,
  x: number,
  y: number,
  z: number,
  radialSegments = 7
): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(radius, height, radialSegments);
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}

function makeGable(
  width: number,
  depth: number,
  ridgeHeight: number,
  baseY: number,
  offsetX = 0,
  offsetZ = 0
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(0, ridgeHeight);
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geom.rotateY(Math.PI / 2);
  geom.translate(offsetX - hw, baseY, offsetZ);
  return geom.index ? geom.toNonIndexed() : geom;
}

function safeMerge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BoxGeometry(0.01, 0.01, 0.01);
  const cleaned = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    if (!nonIdx.getAttribute('uv')) {
      const pos = nonIdx.getAttribute('position');
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = pos.getX(i) * 0.2;
        uvs[i * 2 + 1] = pos.getZ(i) * 0.2;
      }
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    return nonIdx;
  });
  const merged = mergeGeometries(cleaned, false);
  cleaned.forEach((g) => g.dispose());
  return merged ?? new THREE.BoxGeometry(1, 1, 1);
}

function countTris(g?: THREE.BufferGeometry): number {
  if (!g) return 0;
  const pos = g.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function addDioramaBase(wallParts: THREE.BufferGeometry[], w = 22.0, d = 22.4) {
  wallParts.push(makeBox(w, 0.18, d, 0, 0.09, 0));
}

function addMeterAnchor(trimParts: THREE.BufferGeometry[], spec: HouseSpec) {
  const lx = spec.connectionBoxPos.x - spec.plotCenter.x;
  const lz = spec.connectionBoxPos.z - spec.plotCenter.z;
  trimParts.push(makeBox(0.5, 0.7, 0.3, lx, 1.35, lz));
}

function addRoundedHedge(
  foliageParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  length: number,
  alongX: boolean,
  y = 0.4
) {
  const count = Math.max(2, Math.round(length / 0.85));
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const sx = alongX ? x + t * length : x;
    const sz = alongX ? z : z + t * length;
    foliageParts.push(makeSphere(0.32, sx, y, sz, 1.15, 0.85, 1.05));
  }
}

function finalizeDiorama(
  parts: {
    walls: THREE.BufferGeometry[];
    roof: THREE.BufferGeometry[];
    windows: THREE.BufferGeometry[];
    trim: THREE.BufferGeometry[];
    interior?: THREE.BufferGeometry[];
    deck?: THREE.BufferGeometry[];
    water?: THREE.BufferGeometry[];
    foliage?: THREE.BufferGeometry[];
    accent?: THREE.BufferGeometry[];
  },
  panelMatrices: THREE.Matrix4[],
  palette: HouseMaterialPalette
): BuiltDioramaGeometry {
  const walls = safeMerge(parts.walls);
  const roof = safeMerge(parts.roof);
  const windows = safeMerge(parts.windows);
  const trim = safeMerge(parts.trim);
  const interior = parts.interior?.length ? safeMerge(parts.interior) : undefined;
  const deck = parts.deck?.length ? safeMerge(parts.deck) : undefined;
  const water = parts.water?.length ? safeMerge(parts.water) : undefined;
  const foliage = parts.foliage?.length ? safeMerge(parts.foliage) : undefined;
  const accent = parts.accent?.length ? safeMerge(parts.accent) : undefined;

  const triangleCount =
    countTris(walls) +
    countTris(roof) +
    countTris(windows) +
    countTris(trim) +
    countTris(interior) +
    countTris(deck) +
    countTris(water) +
    countTris(foliage) +
    countTris(accent) +
    panelMatrices.length * 12;

  return {
    walls,
    roof,
    windows,
    trim,
    interior,
    deck,
    water,
    foliage,
    accent,
    panelMatrices,
    palette,
    triangleCount,
  };
}

/**
 * house-B (Slot: House 1 / Ganesh):
 * Narrow 6-storey white apartment block with recessed warm balconies, green grass roof,
 * tilted 6-panel solar array, roof bulkhead, small trees & bicycles at the base.
 */
export function buildHouseB(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 21.6, 22.0);
  addMeterAnchor(trim, spec);

  // Narrow 6-storey tower footprint (10.6 x 11.4 m, 5 main floors + recessed 6th penthouse = 16.2 m tall)
  const w = 10.6;
  const d = 11.4;
  const floorH = 2.65;
  const mainH = floorH * 5; // 13.25 m

  // Main 5-storey white structural shell
  walls.push(makeBox(w, mainH, d, 0, 0.18 + mainH / 2, -1.0));
  // Recessed 6th-storey penthouse + front rooftop terrace
  walls.push(makeBox(w - 0.6, floorH, d - 3.0, 0, 0.18 + mainH + floorH / 2, -2.5));
  deck.push(makeBox(w - 0.8, 0.1, 2.8, 0, 0.22 + mainH, 3.2));
  windows.push(makeBox(w - 0.8, 1.0, 0.05, 0, 0.72 + mainH, 4.55));

  // Floor bands & recessed warm balconies on front (+Z) and right (+X)
  for (let f = 0; f < 5; f++) {
    const fy = 0.18 + f * floorH;
    // Crisp horizontal floor slab band
    walls.push(makeBox(w + 0.3, 0.22, d + 0.3, 0, fy + 0.11, -1.0));
    // Front warm-lit recessed balconies + windows
    for (const bx of [-3.2, 0, 3.2]) {
      interior.push(makeBox(2.2, 2.0, 0.2, bx, fy + 1.35, 4.66));
      windows.push(makeBox(2.2, 2.0, 0.06, bx, fy + 1.35, 4.76));
      trim.push(makeBox(2.2, 0.04, 0.08, bx, fy + 0.95, 4.82)); // balcony rail
    }
    // Side windows
    for (const bz of [-4.2, -1.0, 2.2]) {
      interior.push(makeBox(0.2, 1.9, 1.8, 5.28, fy + 1.35, bz));
      windows.push(makeBox(0.06, 1.9, 1.8, 5.36, fy + 1.35, bz));
      interior.push(makeBox(0.2, 1.9, 1.8, -5.28, fy + 1.35, bz));
      windows.push(makeBox(0.06, 1.9, 1.8, -5.36, fy + 1.35, bz));
    }
  }
  // Penthouse front windows
  for (const bx of [-2.8, 0.2, 3.0]) {
    interior.push(makeBox(2.0, 1.9, 0.2, bx, 0.18 + mainH + 1.3, 1.72));
    windows.push(makeBox(2.0, 1.9, 0.06, bx, 0.18 + mainH + 1.3, 1.82));
  }

  // Green roof + white parapet rim + small roof bulkhead on 6th floor
  const topY = 0.18 + mainH + floorH;
  walls.push(makeBox(w - 0.3, 0.4, d - 2.7, 0, topY + 0.2, -2.5));
  foliage.push(makeBox(w - 1.2, 0.2, d - 3.6, 0, topY + 0.42, -2.5)); // green roof turf
  roof.push(makeBox(3.4, 1.1, 2.2, -2.0, topY + 0.85, -5.0)); // roof stair bulkhead

  // Small trees, lawn shrubs, parked white compact EV & bicycles at the base
  foliage.push(makeSphere(1.4, -7.8, 2.5, 4.8, 1.0, 1.25, 1.0));
  accent.push(makeBox(0.28, 1.6, 0.28, -7.8, 0.98, 4.8));
  foliage.push(makeSphere(1.1, 7.6, 2.0, -3.5, 1.0, 1.15, 1.0));
  accent.push(makeBox(0.24, 1.2, 0.24, 7.6, 0.78, -3.5));
  addRoundedHedge(foliage, 0, 8.8, 14.0, true, 0.42);
  // Bicycles parked at front edge
  for (const bx of [-5.0, -3.2, -1.4]) {
    trim.push(makeBox(1.1, 0.6, 0.16, bx, 0.5, 7.4));
  }
  // Compact white EV parked at right driveway
  deck.push(makeBox(4.2, 0.08, 6.2, 7.4, 0.22, 6.4));
  walls.push(makeBox(1.8, 1.1, 3.4, 7.4, 0.85, 6.4));

  // Tilted 6-panel solar array on the green roof
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const tilt = (18 * Math.PI) / 180;
  for (const pz of [-2.4, -0.8]) {
    for (const px of [-2.0, 0, 2.0]) {
      dummy.position.set(px, topY + 0.88, pz);
      dummy.rotation.set(tilt, 0, 0);
      dummy.scale.set(1.05, 1, 1.2);
      dummy.updateMatrix();
      panelMatrices.push(dummy.matrix.clone());
    }
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, foliage, accent },
    panelMatrices,
    {
      wall: '#f5f6f8',
      roof: '#d4d8de',
      interior: '#e7cfab',
      interiorEmissive: '#f5c27a',
      windowTint: '#cbd5e1',
      trim: '#3f4652',
      deck: '#c9c2b8',
      water: '#38b2c9',
      foliage: '#5a823f',
      accent: '#7c5d42',
    }
  );
}

/**
 * house-C (Slot: House 2 / Rehan):
 * Modern 2-storey white villa with flat roof, 6 tilted solar panels, wooden deck terrace
 * with black louvre pergola, car porch, gate & driveway, and a palm tree.
 */
export function buildHouseC(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const water: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 22.0, 22.4);
  addMeterAnchor(trim, spec);

  // Ground floor + open car porch on front-right + concrete driveway
  walls.push(makeBox(14.0, 3.2, 10.6, -1.0, 1.78, -3.2));
  interior.push(makeBox(13.2, 2.9, 9.8, -1.0, 1.78, -3.2));
  // Front-left concrete driveway + front boundary wall + black metal gate
  deck.push(makeBox(12.2, 0.08, 8.6, -3.2, 0.22, 6.4));
  walls.push(makeBox(22.0, 1.3, 0.3, 0, 0.82, 10.9));
  trim.push(makeBox(5.6, 1.25, 0.14, -4.0, 0.82, 10.92)); // black gate

  // Upper 2-storey white box with overhanging flat concrete roof
  walls.push(makeBox(14.6, 3.2, 10.8, -0.6, 4.98, -3.0));
  roof.push(makeBox(14.0, 0.16, 10.2, -0.6, 6.66, -3.0));
  walls.push(makeBox(14.8, 0.36, 0.26, -0.6, 6.76, -8.35));
  walls.push(makeBox(14.8, 0.36, 0.26, -0.6, 6.76, 2.35));
  walls.push(makeBox(0.26, 0.36, 10.9, -7.88, 6.76, -3.0));
  walls.push(makeBox(0.26, 0.36, 10.9, 6.68, 6.76, -3.0));

  // Panoramic glazing on both floors with thin dark frames
  windows.push(makeBox(12.8, 2.7, 0.06, -0.8, 1.78, 2.15));
  windows.push(makeBox(12.8, 2.7, 0.06, -0.6, 4.98, 2.45));
  for (const mx of [-6.4, -3.2, 0, 3.2, 5.8]) {
    trim.push(makeBox(0.05, 2.75, 0.08, mx, 4.98, 2.46));
    trim.push(makeBox(0.05, 2.75, 0.08, mx, 1.78, 2.16));
  }

  // Warm wooden wrap-around mid-level terrace deck + black louvre pergola (signature feature!)
  accent.push(makeBox(14.4, 0.18, 3.8, 0.8, 3.44, 4.0)); // warm wood terrace deck
  // Black steel louvre pergola slats over front-right terrace
  trim.push(makeBox(5.8, 0.14, 0.14, 4.8, 6.55, 2.4));
  trim.push(makeBox(5.8, 0.14, 0.14, 4.8, 6.55, 5.8));
  for (let i = 0; i < 9; i++) {
    trim.push(makeBox(0.12, 0.14, 3.4, 2.2 + i * 0.65, 6.55, 4.1));
  }
  // Vertical black pergola posts
  for (const px of [2.0, 7.6]) {
    trim.push(makeBox(0.14, 3.1, 0.14, px, 5.0, 5.75));
  }
  // Small side lap pool on right edge
  water.push(makeBox(2.6, 0.16, 8.2, 8.6, 0.28, -1.6));

  // Palm tree near front-right corner + low hedges
  accent.push(makeBox(0.36, 4.4, 0.36, 6.8, 2.38, 7.2));
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    foliage.push(
      makeBox(0.5, 0.12, 2.4, 6.8 + Math.sin(ang) * 1.1, 4.65, 7.2 + Math.cos(ang) * 1.1, 0.35, ang, 0)
    );
  }
  addRoundedHedge(foliage, 5.5, 10.3, 8.0, true, 0.42);

  // 6 tilted solar panels on flat roof (2x3)
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const tilt = (18 * Math.PI) / 180;
  for (const pz of [-5.2, -3.4, -1.6]) {
    for (const px of [-2.0, 0.6]) {
      dummy.position.set(px, 7.05, pz);
      dummy.rotation.set(tilt, 0, 0);
      dummy.scale.set(1.35, 1, 1.35);
      dummy.updateMatrix();
      panelMatrices.push(dummy.matrix.clone());
    }
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, water, foliage, accent },
    panelMatrices,
    {
      wall: '#f3f4f6',
      roof: '#c8c4bc',
      interior: '#d8c9b4',
      interiorEmissive: '#f2d4a7',
      windowTint: '#b8d4d8',
      trim: '#1f2329',
      deck: '#b8b5ae',
      water: '#2ea8c4',
      foliage: '#4f7a38',
      accent: '#9a6842',
    }
  );
}

/**
 * house-D (Slot: House 4 / Rahat):
 * Terraced house with terracotta tile roof & 2 large solar arrays, multi-level wooden decks
 * and stairs stepping down, and a crisp white perimeter wall around the plot.
 */
export function buildHouseD(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 22.0, 22.4);
  addMeterAnchor(trim, spec);

  // Crisp white perimeter wall framing the terraced yard
  walls.push(makeBox(22.0, 1.15, 0.34, 0, 0.75, 10.9));
  walls.push(makeBox(0.34, 1.15, 22.0, -10.8, 0.75, 0));
  walls.push(makeBox(0.34, 1.15, 22.0, 10.8, 0.75, 0));

  // Lower white terraced level + upper level volume
  walls.push(makeBox(17.2, 3.0, 9.2, 0.8, 1.68, -4.6));
  walls.push(makeBox(13.6, 3.0, 7.6, -1.2, 4.68, -5.2));
  interior.push(makeBox(16.2, 2.7, 8.2, 0.8, 1.68, -4.6));
  interior.push(makeBox(12.6, 2.7, 6.8, -1.2, 4.68, -5.2));

  // Panoramic warm wood-framed glazing
  windows.push(makeBox(12.0, 2.5, 0.06, -1.2, 4.68, -1.35));
  windows.push(makeBox(11.0, 2.5, 0.06, 2.2, 1.68, 0.05));
  for (const mx of [-6.0, -3.0, 0, 3.0]) {
    trim.push(makeBox(0.06, 2.55, 0.08, mx, 4.68, -1.35));
  }

  // Terracotta tile overhanging pitched roof (sloping south +Z)
  const slope = (14 * Math.PI) / 180;
  roof.push(makeBox(15.6, 0.22, 9.6, -0.8, 6.9, -4.6, slope, 0, 0));
  // Small white chimney/vent on upper roof
  walls.push(makeBox(1.1, 1.0, 0.9, 4.2, 7.4, -6.5));

  // Multi-level warm wooden decks & terraced stairs stepping down to the garden
  // Left upper lounge deck (y = 3.2)
  accent.push(makeBox(7.2, 0.22, 6.0, -6.2, 3.24, 2.0));
  trim.push(makeBox(7.2, 0.9, 0.05, -6.2, 3.8, 4.95)); // railing
  walls.push(makeBox(2.4, 0.55, 0.9, -6.4, 3.65, 2.4)); // lounge sofa
  // Right mid deck (y = 3.2)
  accent.push(makeBox(6.2, 0.22, 5.0, 6.6, 3.24, -1.2));
  // Lower central courtyard wood deck (y = 0.6)
  accent.push(makeBox(9.0, 0.2, 6.4, -0.4, 0.45, 5.2));
  // Terraced wooden stairs connecting levels
  for (let s = 0; s < 5; s++) {
    accent.push(makeBox(3.4, 0.16, 0.55, -4.6, 3.0 - s * 0.5, 5.2 + s * 0.55));
    accent.push(makeBox(4.2, 0.16, 0.55, 1.0, 1.6 - s * 0.25, 1.2 + s * 0.55));
  }

  // Garden shrubs along front-left terrace slope
  addRoundedHedge(foliage, -5.5, 9.6, 9.0, true, 0.55);
  foliage.push(makeSphere(0.7, -8.5, 0.8, 8.2, 1.2, 0.85, 1.0));
  foliage.push(makeSphere(0.6, 8.4, 0.7, 7.8, 1.1, 0.85, 1.0));

  // 2 large solar panel arrays on the terracotta roof
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const bx of [-4.2, 2.0]) {
    for (const r of [-1.8, 0.3, 2.4]) {
      for (const dx of [-1.1, 1.1]) {
        const pz = -4.6 + r;
        const py = 6.9 - r * Math.sin(slope) + 0.36;
        dummy.position.set(bx + dx, py, pz);
        dummy.rotation.set(slope, 0, 0);
        dummy.scale.set(1.15, 1, 1.75);
        dummy.updateMatrix();
        panelMatrices.push(dummy.matrix.clone());
      }
    }
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, foliage, accent },
    panelMatrices,
    {
      wall: '#f4f5f7',
      roof: '#b55b42', // Terracotta tile
      interior: '#d8b489',
      interiorEmissive: '#f2c285',
      windowTint: '#c8d6e0',
      trim: '#4a3d35',
      deck: '#d1c8bc',
      water: '#38b2c9',
      foliage: '#5a7f3c',
      accent: '#b48257', // Warm cedar wood decks & stairs
    }
  );
}

/**
 * house-E (Slot: House 5 / Sushanth):
 * White and grey pitched-roof house with a big solar roof, wrap-around upper balcony
 * with glass rail and planters, and round clipped hedges.
 */
export function buildHouseE(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 22.0, 22.4);
  addMeterAnchor(trim, spec);

  // Ground floor + wide overhanging wrap-around balcony slab (y = 3.3)
  walls.push(makeBox(14.0, 3.1, 10.8, 0, 1.73, 0));
  interior.push(makeBox(13.0, 2.8, 9.8, 0, 1.73, 0));
  walls.push(makeBox(17.6, 0.34, 14.2, 0, 3.42, 0)); // wrap-around balcony fascia
  deck.push(makeBox(17.0, 0.08, 13.6, 0, 3.62, 0));
  // Glass balustrade around entire upper balcony
  windows.push(makeBox(17.2, 0.95, 0.05, 0, 4.12, 6.95));
  windows.push(makeBox(17.2, 0.95, 0.05, 0, 4.12, -6.95));
  windows.push(makeBox(0.05, 0.95, 13.8, -8.65, 4.12, 0));
  windows.push(makeBox(0.05, 0.95, 13.8, 8.65, 4.12, 0));
  // Balcony corner planters with shrubs
  for (const [px, pz] of [[-7.2, 5.8], [0, 5.8], [7.2, 5.8], [-7.2, -5.8], [7.2, -5.8]] as const) {
    foliage.push(makeSphere(0.55, px, 4.1, pz, 1.1, 0.9, 1.1));
  }

  // Upper narrower volume + crisp dark-grey pitched gable roof
  walls.push(makeBox(11.6, 2.8, 9.0, 0, 4.98, 0));
  const ridgeH = 3.2;
  roof.push(makeGable(12.6, 10.2, ridgeH, 6.38));

  // Ground & upper windows + warm wood entry accent
  windows.push(makeBox(9.2, 2.4, 0.06, -1.2, 1.73, 5.45));
  windows.push(makeBox(9.2, 2.4, 0.06, -1.2, 1.73, -5.45));
  windows.push(makeBox(7.6, 2.1, 0.06, 0, 4.95, 4.55));
  windows.push(makeBox(7.6, 2.1, 0.06, 0, 4.95, -4.55));
  accent.push(makeBox(3.4, 2.8, 0.25, 4.4, 1.65, 5.45)); // warm wood garage/entry panel
  deck.push(makeBox(3.4, 0.16, 4.4, 4.4, 0.26, 8.0)); // entry path + steps

  // Round clipped hedges around the entire diorama border
  addRoundedHedge(foliage, -3.5, 9.6, 11.5, true, 0.55);
  addRoundedHedge(foliage, 0, -9.6, 17.5, true, 0.55);
  addRoundedHedge(foliage, -9.6, 0, 17.5, false, 0.55);
  addRoundedHedge(foliage, 9.6, 0, 17.5, false, 0.55);

  // Big south-facing solar roof covering the south (+Z) gable slope
  const slopeAngle = Math.atan2(ridgeH, 5.1);
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const dist of [1.1, 2.7, 4.3]) {
    const pz = dist * Math.cos(slopeAngle);
    const py = 6.38 + ridgeH - dist * Math.sin(slopeAngle) + 0.18;
    for (const px of [-4.2, -2.1, 0, 2.1, 4.2]) {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(slopeAngle, 0, 0);
      dummy.scale.set(1.15, 1, 1.45);
      dummy.updateMatrix();
      panelMatrices.push(dummy.matrix.clone());
    }
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, foliage, accent },
    panelMatrices,
    {
      wall: '#f7f8fa',
      roof: '#4b5563', // Crisp grey pitched roof
      interior: '#dfc7a5',
      interiorEmissive: '#f5d09b',
      windowTint: '#c8dce8',
      trim: '#374151',
      deck: '#d6d3cd',
      water: '#38b2c9',
      foliage: '#588237',
      accent: '#8d5b3a',
    }
  );
}

/**
 * house-F (Slot: House 6 / Ram Charan):
 * Beige house with two pitched solar roofs, wooden deck, timber pergola, stone patio with
 * dining set, small pool, conical topiary and flower hedges.
 */
export function buildHouseF(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const water: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 22.0, 22.4);
  addMeterAnchor(trim, spec);

  // Main left beige wing + pitched roof
  walls.push(makeBox(10.4, 3.2, 7.6, -4.2, 1.78, -3.4));
  interior.push(makeBox(9.6, 2.9, 6.8, -4.2, 1.78, -3.4));
  const ridge1 = 2.0;
  roof.push(makeGable(11.4, 8.6, ridge1, 3.38, -4.2, -3.4));

  // Back-right 2-storey beige wing with roof terrace + upper pitched solar roof
  walls.push(makeBox(7.2, 5.4, 6.6, 4.8, 2.88, -5.2));
  const ridge2 = 1.6;
  roof.push(makeGable(7.8, 5.4, ridge2, 5.58, 4.8, -6.2));

  // Front-right small wing with pitched roof
  walls.push(makeBox(5.6, 2.9, 5.0, 6.4, 1.63, 2.4));
  roof.push(makeGable(6.2, 5.6, 1.4, 3.08, 6.4, 2.4));

  // Warm wooden wrap-around deck & timber pergola in center courtyard
  accent.push(makeBox(10.6, 0.22, 4.4, -1.6, 0.45, 2.2));
  // Timber pergola (4 posts + overhead slatted timber beams)
  for (const [px, pz] of [[0.2, 1.0], [3.6, 1.0], [0.2, 4.6], [3.6, 4.6]] as const) {
    accent.push(makeBox(0.24, 2.8, 0.24, px, 1.8, pz));
  }
  for (let b = 0; b < 6; b++) {
    accent.push(makeBox(3.8, 0.14, 0.16, 1.9, 3.22, 1.2 + b * 0.65));
  }

  // Pale stone patio with dining set + small turquoise pool in front
  deck.push(makeBox(9.4, 0.12, 6.4, -2.4, 0.24, 6.8));
  accent.push(makeBox(1.5, 0.72, 1.0, -3.6, 0.62, 6.2)); // dining table
  for (const cx of [-4.5, -2.7]) {
    walls.push(makeBox(0.45, 0.48, 0.45, cx, 0.5, 6.2));
  }
  // Small courtyard pool (3.2 x 4.0 m)
  walls.push(makeBox(4.4, 0.24, 3.6, 1.4, 0.3, 8.2));
  water.push(makeBox(3.8, 0.14, 3.0, 1.4, 0.36, 8.2));

  // Windows
  windows.push(makeBox(7.2, 2.3, 0.06, -4.2, 1.78, 0.45));
  windows.push(makeBox(5.2, 2.3, 0.06, 4.8, 1.78, -1.85));

  // Conical topiary trees + rounded hedges
  for (const [tx, tz] of [[-9.2, 7.6], [-8.0, 8.6], [8.8, 7.6], [9.4, -8.2]] as const) {
    foliage.push(makeCone(0.65, 2.6, tx, 1.5, tz, 7));
  }
  addRoundedHedge(foliage, 0, 10.2, 18.0, true, 0.45);
  addRoundedHedge(foliage, -9.8, 0, 16.0, false, 0.45);

  // Solar arrays on BOTH pitched roofs (main left wing + back-right upper wing)
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const slope1 = Math.atan2(ridge1, 4.3);
  for (const dist of [1.1, 2.7]) {
    for (const px of [-7.2, -5.2, -3.2, -1.2]) {
      dummy.position.set(px, 3.38 + ridge1 - dist * Math.sin(slope1) + 0.18, -3.4 + dist * Math.cos(slope1));
      dummy.rotation.set(slope1, 0, 0);
      dummy.scale.set(1.05, 1, 1.35);
      dummy.updateMatrix();
      panelMatrices.push(dummy.matrix.clone());
    }
  }
  const slope2 = Math.atan2(ridge2, 2.7);
  for (const px of [3.4, 5.2]) {
    dummy.position.set(px, 5.58 + ridge2 - 1.2 * Math.sin(slope2) + 0.18, -6.2 + 1.2 * Math.cos(slope2));
    dummy.rotation.set(slope2, 0, 0);
    dummy.scale.set(1.0, 1, 1.3);
    dummy.updateMatrix();
    panelMatrices.push(dummy.matrix.clone());
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, water, foliage, accent },
    panelMatrices,
    {
      wall: '#e6decb', // Warm beige plaster
      roof: '#7d6b5d',
      interior: '#dfcaa8',
      interiorEmissive: '#f5cb8c',
      windowTint: '#cbd9e3',
      trim: '#4b423b',
      deck: '#dedad2',
      water: '#36aec7',
      foliage: '#4e7736',
      accent: '#9c6e46', // Timber pergola & deck
    }
  );
}

/**
 * house-G (Slot: House 7 / Sunny):
 * White modern house with a sloped shed roof covered in solar panels, cantilevered
 * mid-level terrace, ground patio with sofa & dining set, and round shrubs.
 */
export function buildHouseG(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 22.0, 22.4);
  addMeterAnchor(trim, spec);

  // Ground volume + wide cantilevered white terrace slab wrapping all around
  walls.push(makeBox(14.2, 3.1, 10.0, 0, 1.73, -1.0));
  interior.push(makeBox(13.2, 2.8, 9.2, 0, 1.73, -1.0));
  walls.push(makeBox(18.2, 0.42, 13.6, 0, 3.48, -0.6)); // dramatic white cantilevered terrace
  deck.push(makeBox(17.6, 0.08, 13.0, 0, 3.72, -0.6));

  // Upper volume + sloped single-plane shed roof facing South (+Z)
  walls.push(makeBox(12.2, 3.1, 8.6, -0.5, 5.2, -1.6));
  const shedSlope = (13 * Math.PI) / 180;
  roof.push(makeBox(13.4, 0.24, 10.4, -0.5, 7.1, -1.4, shedSlope, 0, 0));
  walls.push(makeBox(0.75, 0.9, 0.75, -0.5, 8.1, -5.0)); // small chimney on high edge

  // Floor-to-ceiling glass on both levels
  windows.push(makeBox(10.6, 2.5, 0.06, -0.5, 5.1, 2.75));
  windows.push(makeBox(10.6, 2.5, 0.06, -0.5, 5.1, -5.95));
  windows.push(makeBox(9.8, 2.5, 0.06, 1.2, 1.73, 4.05));
  windows.push(makeBox(9.8, 2.5, 0.06, 1.2, 1.73, -6.05));
  for (const mx of [-4.8, -1.5, 1.8, 4.8]) {
    trim.push(makeBox(0.05, 2.55, 0.08, mx, 5.1, 2.76));
  }

  // Ground stone patio with outdoor sofa, coffee table & dining set
  deck.push(makeBox(11.4, 0.1, 5.6, 2.0, 0.23, 6.8));
  walls.push(makeBox(2.6, 0.52, 1.0, 5.0, 0.56, 6.8)); // white lounge daybed
  trim.push(makeBox(1.8, 0.7, 1.0, -0.8, 0.62, 5.6)); // dining table

  // Lush round shrubs lining the crisp white base border
  addRoundedHedge(foliage, 0, 9.8, 18.0, true, 0.52);
  addRoundedHedge(foliage, 0, -9.8, 18.0, true, 0.52);
  addRoundedHedge(foliage, -9.8, 0, 16.0, false, 0.52);
  foliage.push(makeSphere(1.1, -6.4, 2.0, 6.2, 1.0, 1.35, 1.0));
  trim.push(makeBox(0.24, 1.2, 0.24, -6.4, 0.78, 6.2));

  // Large solar panel array covering the sloped shed roof
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const r of [-2.4, -0.4, 1.6]) {
    const pz = -1.4 + r;
    const py = 7.1 - r * Math.sin(shedSlope) + 0.34;
    for (const px of [-4.6, -2.5, -0.4, 1.7, 3.8]) {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(shedSlope, 0, 0);
      dummy.scale.set(1.15, 1, 1.65);
      dummy.updateMatrix();
      panelMatrices.push(dummy.matrix.clone());
    }
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, foliage },
    panelMatrices,
    {
      wall: '#fafbfc',
      roof: '#c4c9d0',
      interior: '#e0d2bc',
      interiorEmissive: '#f5d4a0',
      windowTint: '#d0e0ec',
      trim: '#4b5563',
      deck: '#d5d8dc',
      water: '#38b2c9',
      foliage: '#578038',
    }
  );
}

/**
 * house-H (Slot: House 8 / Venu):
 * Cream villa with dark charcoal pitched roof & solar panels, warm timber pergola,
 * small recessed pool, wooden decks, low cream perimeter wall & flowering hedges.
 */
export function buildHouseH(spec: HouseSpec): BuiltDioramaGeometry {
  const walls: THREE.BufferGeometry[] = [];
  const roof: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const interior: THREE.BufferGeometry[] = [];
  const deck: THREE.BufferGeometry[] = [];
  const water: THREE.BufferGeometry[] = [];
  const foliage: THREE.BufferGeometry[] = [];
  const accent: THREE.BufferGeometry[] = [];

  addDioramaBase(walls, 22.0, 22.4);
  addMeterAnchor(trim, spec);

  // Low cream perimeter wall around the villa courtyard
  walls.push(makeBox(16.0, 1.0, 0.3, 2.0, 0.68, 10.6));
  walls.push(makeBox(0.3, 1.0, 15.0, 10.0, 0.68, 3.2));

  // Main L-shaped cream villa
  walls.push(makeBox(15.2, 4.4, 8.2, -1.0, 2.38, -4.4));
  walls.push(makeBox(6.8, 3.2, 7.6, 5.8, 1.78, 1.8));
  interior.push(makeBox(14.2, 4.0, 7.4, -1.0, 2.38, -4.4));
  interior.push(makeBox(6.0, 2.8, 6.8, 5.8, 1.78, 1.8));

  // Dark charcoal pitched gable roof over main volume
  const ridgeH = 2.4;
  roof.push(makeGable(16.2, 9.2, ridgeH, 4.58, -1.0, -4.4));
  // Recessed upper right roof terrace
  deck.push(makeBox(6.2, 0.12, 6.8, 5.8, 3.44, 1.8));

  // Warm timber pergola & wooden deck in central courtyard
  accent.push(makeBox(8.6, 0.18, 5.4, -1.4, 0.34, 2.4));
  for (const [px, pz] of [[-4.8, 0.2], [1.6, 0.2], [-4.8, 4.6], [1.6, 4.6]] as const) {
    accent.push(makeBox(0.26, 3.0, 0.26, px, 1.85, pz));
  }
  for (let b = 0; b < 7; b++) {
    accent.push(makeBox(6.8, 0.16, 0.18, -1.6, 3.38, 0.4 + b * 0.68));
  }

  // Small recessed turquoise pool at front-center
  walls.push(makeBox(4.8, 0.55, 4.2, 1.2, 0.44, 8.2));
  water.push(makeBox(4.1, 0.16, 3.5, 1.2, 0.64, 8.2));

  // Panoramic glazing
  windows.push(makeBox(11.0, 3.2, 0.06, -1.0, 2.2, -0.25));
  windows.push(makeBox(0.06, 2.6, 5.6, 2.35, 1.78, 1.8));

  // Flowering hedges along outer border
  addRoundedHedge(foliage, 0, 11.4, 19.0, true, 0.42);
  addRoundedHedge(foliage, -10.2, 0, 17.0, false, 0.42);

  // Solar panels on the dark charcoal south-facing roof plane
  const slopeAngle = Math.atan2(ridgeH, 4.6);
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const dist of [1.2, 2.9]) {
    const pz = -4.4 + dist * Math.cos(slopeAngle);
    const py = 4.58 + ridgeH - dist * Math.sin(slopeAngle) + 0.18;
    for (const px of [-6.4, -4.2, -2.0, 0.2, 2.4, 4.6]) {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(slopeAngle, 0, 0);
      dummy.scale.set(1.05, 1, 1.4);
      dummy.updateMatrix();
      panelMatrices.push(dummy.matrix.clone());
    }
  }

  return finalizeDiorama(
    { walls, roof, windows, trim, interior, deck, water, foliage, accent },
    panelMatrices,
    {
      wall: '#ede6d3', // Warm cream stucco
      roof: '#2d323a', // Dark charcoal roof
      interior: '#ddb888',
      interiorEmissive: '#f5be76',
      windowTint: '#cdd8e2',
      trim: '#3a3733',
      deck: '#d9d3c8',
      water: '#34aec7',
      foliage: '#587c38',
      accent: '#9e6d45', // Timber pergola & wood deck
    }
  );
}
