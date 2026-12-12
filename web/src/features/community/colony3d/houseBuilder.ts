/**
 * Procedural House Builder for Colony 3D.
 * Builds 4 distinct architectural designs (A, B, C, D) merged per material (<= 6 draw calls, <= 2,500 tris each)
 * plus south-facing rooftop solar panel transforms (1.7 x 1.0 m) for InstancedMesh rendering.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HouseSpec } from './types';
import {
  buildHouseB,
  buildHouseC,
  buildHouseD,
  buildHouseE,
  buildHouseF,
  buildHouseG,
  buildHouseH,
  type HouseMaterialPalette,
} from './houseDioramas';

export type { HouseMaterialPalette };

export interface BuiltHouseGeometry {
  walls: THREE.BufferGeometry;
  roof: THREE.BufferGeometry;
  windows: THREE.BufferGeometry;
  trim: THREE.BufferGeometry; // doors, garage roll-up, porch posts, EV wallbox, connection box
  interior?: THREE.BufferGeometry; // warm wood interior walls/floors/furniture visible through glass
  deck?: THREE.BufferGeometry; // warm stone/timber courtyard deck
  water?: THREE.BufferGeometry; // courtyard pool
  foliage?: THREE.BufferGeometry; // rooftop planters & rounded hedges
  accent?: THREE.BufferGeometry; // timber pergolas, wood decks, trunks
  panelMatrices: THREE.Matrix4[];
  palette?: HouseMaterialPalette;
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

function makeGablePrism(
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

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
  });
  geom.rotateY(Math.PI / 2);
  geom.translate(offsetX - hw, baseY, offsetZ);
  return geom.index ? geom.toNonIndexed() : geom;
}

function makeHipRoof(width: number, depth: number, height: number, baseY: number): THREE.BufferGeometry {
  const geom = new THREE.ConeGeometry(1, height, 4);
  geom.rotateY(Math.PI / 4);
  const scaleX = (width * 1.06) / Math.SQRT2;
  const scaleZ = (depth * 1.06) / Math.SQRT2;
  geom.scale(scaleX, 1, scaleZ);
  geom.translate(0, baseY + height / 2, 0);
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

function countTriangles(geom: THREE.BufferGeometry): number {
  const pos = geom.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function buildSolarPanelMatrices(
  spec: HouseSpec,
  roofSlopeRad: number,
  roofBaseY: number,
  roofSpanX: number,
  southCenterZ: number,
  southDepth: number
): THREE.Matrix4[] {
  const matrices: THREE.Matrix4[] = [];
  const count = spec.panelCount;
  const panelW = 1.7;
  const panelD = 1.0;
  const gapX = 0.22;
  const gapZ = 0.22;

  const maxCols = Math.max(2, Math.floor((roofSpanX - 1.2) / (panelW + gapX)));
  const cols = Math.min(count, maxCols);
  const rows = Math.ceil(count / cols);

  const totalW = cols * panelW + (cols - 1) * gapX;
  const totalD = rows * panelD + (rows - 1) * gapZ;
  const startX = -totalW / 2 + panelW / 2;
  const startZ = southCenterZ - Math.min(totalD, southDepth - 0.8) / 2 + panelD / 2;

  const dummy = new THREE.Object3D();
  let placed = 0;

  for (let r = 0; r < rows && placed < count; r++) {
    for (let c = 0; c < cols && placed < count; c++) {
      const px = startX + c * (panelW + gapX);
      const pz = startZ + r * (panelD + gapZ);
      let py = roofBaseY;
      if (spec.style === 'C') {
        py = roofBaseY + 0.35;
      } else {
        const distFromRidge = Math.max(0, pz);
        const ridgeH = spec.style === 'A' ? 2.4 : spec.style === 'D' ? 2.1 : 1.9;
        py = roofBaseY + ridgeH - distFromRidge * Math.tan(roofSlopeRad) + 0.14;
      }
      dummy.position.set(px, py, pz);
      dummy.rotation.set(roofSlopeRad, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      placed++;
    }
  }

  return matrices;
}

/**
 * Builds the bespoke modern 2-storey white luxury solar villa for My House (house-3):
 * - Stepped L-shaped white cubic architecture with cantilevered upper wing & rooftop terrace
 * - Floor-to-ceiling wrap-around warm-lit glass curtain walls with dark mullions
 * - Left lounge deck + wide central stone steps + right poolside lounge deck + L-shaped turquoise pool
 * - Rooftop solar panel array cleanly attached on the main upper roof deck
 */
function makeSphere(
  radius: number,
  x: number,
  y: number,
  z: number,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1
): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(radius, 8, 6);
  g.scale(scaleX, scaleY, scaleZ);
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
}

/**
 * Builds the bespoke modern 2-storey white villa for My House (house-3):
 * - Thin white architectural model base slab + pale stone stepping pavers in lawn
 * - Two interlocking white L-shaped volumes with thin 15 cm overhanging flat roof slabs
 * - Thin 3 cm dark-grey glass frames + pale reflective glass + warm wood interior with floor, sofa, dining table
 * - 3 evenly spaced solar panel arrays + 1 small vent box on the upper roof
 * - Open terrace on lower front-left volume with pale stone deck, glass balustrade, dining table + 6 chairs, 2 planters
 * - Left glass guest pavilion with flat roof + lounge seating
 * - Wide 3 m x 8 m rectangular pool with white coping, entry steps, stone deck, and 4 white sun loungers
 * - Low thin rounded hedges (0.4 m tall, 0.3 m wide) and small round shrubs
 */
function buildMyHouseVilla(spec: HouseSpec): BuiltHouseGeometry {
  const wallParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const winParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const interiorParts: THREE.BufferGeometry[] = [];
  const deckParts: THREE.BufferGeometry[] = [];
  const waterParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  // 1. Thin white architectural base slab with clean edge around My House's plot (22.6 x 22.8 m)
  wallParts.push(makeBox(22.6, 0.22, 22.8, 0, 0.11, 0));
  // Subtle crisp white perimeter curb (0.32 m tall)
  wallParts.push(makeBox(22.6, 0.32, 0.24, 0, 0.28, 11.28));
  wallParts.push(makeBox(22.6, 0.32, 0.24, 0, 0.28, -11.28));
  wallParts.push(makeBox(0.24, 0.32, 22.8, -11.18, 0.28, 0));
  wallParts.push(makeBox(0.24, 0.32, 22.8, 11.18, 0.28, 0));

  // 2. Ground floor — wide lower white volume (back & front-left)
  wallParts.push(makeBox(16.4, 0.24, 11.4, 0.4, 0.34, -4.4));
  // Solid white back & side walls
  wallParts.push(makeBox(16.4, 3.1, 0.35, 0.4, 2.0, -9.95));
  wallParts.push(makeBox(0.35, 3.1, 10.6, -7.62, 2.0, -4.6));
  wallParts.push(makeBox(0.35, 3.1, 9.6, 8.42, 2.0, -5.1));
  // Slender white structural columns along front glass line
  for (const cx of [-4.0, 0.4, 4.6, 8.35]) {
    wallParts.push(makeBox(0.24, 3.05, 0.24, cx, 1.98, 0.2));
  }

  // Soft warm wood interior on ground floor (visible floor, neutral back wall, sofa, dining table)
  interiorParts.push(makeBox(15.4, 0.08, 9.6, 0.4, 0.49, -4.8));
  interiorParts.push(makeBox(15.4, 2.85, 0.14, 0.4, 1.95, -9.65));
  interiorParts.push(makeBox(0.18, 2.85, 6.2, -0.6, 1.95, -6.4));
  interiorParts.push(makeBox(15.4, 0.08, 9.6, 0.4, 3.42, -4.8));
  // Ground interior sofa (left) & dining table + chairs (right)
  wallParts.push(makeBox(3.2, 0.65, 1.05, -4.2, 0.85, -3.4));
  wallParts.push(makeBox(1.2, 0.35, 0.75, -4.2, 0.7, -1.9));
  interiorParts.push(makeBox(2.4, 0.72, 1.15, 3.4, 0.88, -3.4));
  wallParts.push(makeBox(0.45, 0.48, 0.45, 2.6, 0.76, -2.5));
  wallParts.push(makeBox(0.45, 0.48, 0.45, 4.2, 0.76, -2.5));

  // Floor-to-ceiling glass on ground floor with ultra-thin 3 cm dark-grey frames
  winParts.push(makeBox(15.4, 2.95, 0.05, 0.4, 1.98, -0.2));
  winParts.push(makeBox(0.05, 2.95, 8.2, 8.2, 1.98, -4.4));
  // Thin 3 cm (0.03 m) horizontal top/bottom rails & vertical mullions
  trimParts.push(makeBox(15.4, 0.035, 0.06, 0.4, 3.45, -0.2));
  trimParts.push(makeBox(15.4, 0.035, 0.06, 0.4, 0.5, -0.2));
  for (const mx of [-6.8, -3.2, 0.4, 4.0, 7.6]) {
    trimParts.push(makeBox(0.03, 2.95, 0.06, mx, 1.98, -0.2));
  }

  // 3. Lower front-left cantilevered terrace slab (15 cm thin white roof slab with slight overhang)
  wallParts.push(makeBox(9.2, 0.16, 5.2, -3.4, 3.56, 0.9));
  // Pale stone terrace deck on top of lower volume
  deckParts.push(makeBox(8.8, 0.06, 4.8, -3.4, 3.67, 0.9));
  // Glass balustrade around the open terrace edges
  winParts.push(makeBox(8.8, 1.0, 0.04, -3.4, 4.2, 3.28));
  winParts.push(makeBox(0.04, 1.0, 4.8, -7.78, 4.2, 0.9));
  trimParts.push(makeBox(8.8, 0.03, 0.05, -3.4, 4.7, 3.28));
  trimParts.push(makeBox(0.05, 0.03, 4.8, -7.78, 4.7, 0.9));
  // Outdoor dining table with 6 chairs on the terrace
  interiorParts.push(makeBox(2.2, 0.08, 1.1, -3.4, 4.35, 1.1));
  trimParts.push(makeBox(0.1, 0.62, 0.1, -4.2, 4.02, 1.1));
  trimParts.push(makeBox(0.1, 0.62, 0.1, -2.6, 4.02, 1.1));
  for (const cx of [-4.2, -3.4, -2.6]) {
    wallParts.push(makeBox(0.42, 0.48, 0.42, cx, 3.94, 0.25));
    wallParts.push(makeBox(0.42, 0.48, 0.42, cx, 3.94, 1.95));
  }
  // 2 white planter boxes with round shrubs on the terrace
  wallParts.push(makeBox(1.5, 0.45, 0.5, -6.7, 3.92, 2.8));
  foliageParts.push(makeSphere(0.32, -7.0, 4.3, 2.8, 1.1, 0.85, 0.9));
  foliageParts.push(makeSphere(0.3, -6.3, 4.28, 2.8, 1.0, 0.85, 0.9));
  wallParts.push(makeBox(1.5, 0.45, 0.5, -0.3, 3.92, 2.8));
  foliageParts.push(makeSphere(0.32, -0.6, 4.3, 2.8, 1.1, 0.85, 0.9));
  foliageParts.push(makeSphere(0.3, 0.05, 4.28, 2.8, 1.0, 0.85, 0.9));

  // 4. Upper interlocking volume (back-right + cantilevered right wing)
  // Floor slab
  wallParts.push(makeBox(16.6, 0.18, 7.6, 0.5, 3.56, -6.1));
  wallParts.push(makeBox(8.2, 0.18, 5.4, 4.7, 3.56, 0.1));
  // Solid white back & left-side walls
  wallParts.push(makeBox(16.6, 3.05, 0.35, 0.5, 5.15, -9.85));
  wallParts.push(makeBox(0.35, 3.05, 7.4, -7.62, 5.15, -6.2));
  // Warm wood upper interior floor, back wall & living furniture
  interiorParts.push(makeBox(15.6, 0.08, 7.0, 0.5, 3.69, -6.1));
  interiorParts.push(makeBox(7.4, 0.08, 4.8, 4.7, 3.69, 0.1));
  interiorParts.push(makeBox(15.6, 2.85, 0.14, 0.5, 5.12, -9.55));
  interiorParts.push(makeBox(0.18, 2.85, 5.6, 0.2, 5.12, -6.4));
  wallParts.push(makeBox(2.8, 0.6, 1.0, 4.6, 4.02, -0.6));
  interiorParts.push(makeBox(1.4, 0.36, 0.8, 4.6, 3.9, 0.9));

  // Upper panoramic floor-to-ceiling glass with thin 3 cm dark-grey frames
  winParts.push(makeBox(8.2, 2.9, 0.05, -3.5, 5.12, -2.35));
  winParts.push(makeBox(7.8, 2.9, 0.05, 4.7, 5.12, 2.75));
  winParts.push(makeBox(0.05, 2.9, 5.2, 8.58, 5.12, 0.15));
  winParts.push(makeBox(0.05, 2.9, 5.0, 0.78, 5.12, 0.2));
  trimParts.push(makeBox(8.2, 0.035, 0.06, -3.5, 6.56, -2.35));
  trimParts.push(makeBox(7.8, 0.035, 0.06, 4.7, 6.56, 2.75));
  for (const mx of [-7.0, -3.5, 0.0]) {
    trimParts.push(makeBox(0.03, 2.9, 0.06, mx, 5.12, -2.35));
  }
  for (const mx of [1.0, 3.5, 6.0, 8.5]) {
    trimParts.push(makeBox(0.03, 2.9, 0.06, mx, 5.12, 2.75));
  }

  // 5. Thin 15 cm overhanging flat white roof slabs + grey roof surface (NO thick parapet)
  // Upper main roof slab with 0.45 m overhang
  wallParts.push(makeBox(17.5, 0.16, 8.5, 0.5, 6.66, -6.1));
  roofParts.push(makeBox(16.9, 0.06, 7.9, 0.5, 6.77, -6.1));
  // Subtle crisp 16 cm edge trim around upper roof
  wallParts.push(makeBox(17.5, 0.16, 0.18, 0.5, 6.82, -10.26));
  wallParts.push(makeBox(17.5, 0.16, 0.18, 0.5, 6.82, -1.94));
  wallParts.push(makeBox(0.18, 0.16, 8.5, -8.16, 6.82, -6.1));
  wallParts.push(makeBox(0.18, 0.16, 8.5, 9.16, 6.82, -6.1));
  // One small square white vent box on the upper roof
  wallParts.push(makeBox(0.85, 0.55, 0.85, -6.8, 7.06, -3.1));

  // Right cantilevered wing flat roof slab (15 cm) + pale grey roof terrace
  wallParts.push(makeBox(8.9, 0.16, 5.9, 4.7, 6.66, 0.15));
  deckParts.push(makeBox(8.2, 0.06, 5.2, 4.7, 6.77, 0.15));

  // 6. Left-side glass guest pavilion with thin flat roof (15 cm) & lounge seating
  wallParts.push(makeBox(4.8, 0.2, 4.8, -8.2, 0.32, 5.6));
  deckParts.push(makeBox(4.4, 0.06, 4.4, -8.2, 0.45, 5.6));
  // Pavilion back wall + thin 15 cm flat overhanging roof
  wallParts.push(makeBox(0.24, 2.8, 4.4, -10.45, 1.82, 5.6));
  wallParts.push(makeBox(4.6, 2.8, 0.24, -8.2, 1.82, 3.5));
  wallParts.push(makeBox(5.3, 0.15, 5.2, -8.2, 3.28, 5.6));
  // Pavilion glass walls with thin 3 cm frames
  winParts.push(makeBox(4.4, 2.75, 0.04, -8.2, 1.82, 7.75));
  winParts.push(makeBox(0.04, 2.75, 4.2, -6.0, 1.82, 5.6));
  trimParts.push(makeBox(0.03, 2.75, 0.05, -8.2, 1.82, 7.75));
  trimParts.push(makeBox(0.05, 2.75, 0.03, -6.0, 1.82, 5.6));
  // Lounge seating inside pavilion
  wallParts.push(makeBox(2.2, 0.52, 0.85, -8.4, 0.74, 4.4));
  wallParts.push(makeBox(0.85, 0.52, 1.9, -9.6, 0.74, 5.9));
  interiorParts.push(makeBox(1.1, 0.28, 0.8, -8.0, 0.62, 6.0));

  // 7. Wide central stone steps leading down to pool deck
  for (let s = 0; s < 5; s++) {
    deckParts.push(makeBox(3.4, 0.12, 0.5, -2.2, 0.54 - s * 0.08, 3.3 + s * 0.5));
  }

  // 8. Wide rectangular pool (3 m x 8 m) with white coping edge, steps & stone deck + 4 white sun loungers
  // Stone deck surrounding the pool (x = 0.6..10.2, z = 2.6..7.2)
  deckParts.push(makeBox(9.6, 0.14, 4.6, 5.4, 0.29, 4.9));
  // 4 white sun loungers on the stone deck facing the pool
  for (const lx of [1.8, 3.9, 6.0, 8.1]) {
    wallParts.push(makeBox(0.85, 0.16, 1.9, lx, 0.44, 5.0));
    wallParts.push(makeBox(0.85, 0.36, 0.55, lx, 0.56, 4.2, -0.45, 0, 0));
  }
  // White coping border around the 3 m x 8 m rectangular pool (x = 1.4..9.4, z = 7.4..10.4)
  wallParts.push(makeBox(8.7, 0.24, 3.7, 5.4, 0.3, 8.9));
  // Rectangular turquoise pool water (8.0 m x 3.0 m)
  waterParts.push(makeBox(8.0, 0.14, 3.0, 5.4, 0.36, 8.9));
  // Entry steps going into the pool on the left side
  for (let ps = 0; ps < 3; ps++) {
    wallParts.push(makeBox(0.42, 0.14, 2.8, 1.65 + ps * 0.48, 0.4 - ps * 0.04, 8.9));
  }

  // 9. Pale stone stepping pavers in the front-left lawn
  for (let pv = 0; pv < 6; pv++) {
    deckParts.push(makeBox(1.5, 0.06, 0.55, -3.2, 0.25, 6.2 + pv * 0.85));
  }

  // 10. Thin, low, rounded hedges (0.4 m tall, 0.3 m wide) + small round shrubs + flower planters
  const pushRoundedHedge = (hx: number, hz: number, length: number, alongX: boolean) => {
    const count = Math.max(2, Math.round(length / 0.55));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      const sx = alongX ? hx + t * length : hx;
      const sz = alongX ? hz : hz + t * length;
      foliageParts.push(makeSphere(0.22, sx, 0.42, sz, 1.15, 0.9, 1.0));
    }
  };
  // Low rounded hedge along pool front & right edge
  pushRoundedHedge(5.4, 10.9, 8.8, true);
  pushRoundedHedge(10.5, 6.2, 7.6, false);
  // Low rounded hedge framing front-left lawn
  pushRoundedHedge(-7.5, 10.7, 5.6, true);
  // Small ornamental round shrubs in front-left lawn
  for (const [sx, sz, r] of [
    [-9.2, 9.2, 0.42],
    [-6.6, 9.6, 0.36],
    [-5.2, 8.8, 0.32],
    [-1.1, 9.8, 0.38],
    [10.2, 1.8, 0.36],
  ] as const) {
    foliageParts.push(makeSphere(r, sx, 0.22 + r * 0.75, sz, 1.1, 0.85, 1.1));
  }

  // 11. Connection box + smart meter at front boundary wall (anchor preserved)
  const localBoxX = spec.connectionBoxPos.x - spec.plotCenter.x;
  const localBoxZ = spec.connectionBoxPos.z - spec.plotCenter.z;
  trimParts.push(makeBox(0.5, 0.7, 0.3, localBoxX, 1.35, localBoxZ));

  // 12. 3 large evenly-spaced rooftop solar panel arrays on the upper roof, tilted slightly (6 deg)
  const panelMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const tiltRad = (6 * Math.PI) / 180;
  const bankCentersX = [-4.2, 0.5, 5.2];
  const rowZs = [-8.1, -6.1, -4.1];
  for (const bx of bankCentersX) {
    for (const pz of rowZs) {
      for (const dx of [-0.95, 0.95]) {
        dummy.position.set(bx + dx, 6.9, pz);
        dummy.rotation.set(tiltRad, 0, 0);
        dummy.scale.set(1.05, 1, 1.75);
        dummy.updateMatrix();
        panelMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const walls = safeMerge(wallParts);
  const roof = safeMerge(roofParts);
  const windows = safeMerge(winParts);
  const trim = safeMerge(trimParts);
  const interior = safeMerge(interiorParts);
  const deck = safeMerge(deckParts);
  const water = safeMerge(waterParts);
  const foliage = safeMerge(foliageParts);

  const triangleCount =
    countTriangles(walls) +
    countTriangles(roof) +
    countTriangles(windows) +
    countTriangles(trim) +
    countTriangles(interior) +
    countTriangles(deck) +
    countTriangles(water) +
    countTriangles(foliage) +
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
    panelMatrices,
    palette: {
      wall: '#fafbfc',
      roof: '#c9cdd3',
      interior: '#e2d1b7',
      interiorEmissive: '#f6d5a3',
      windowTint: '#d8e6f3',
      trim: '#4b5563',
      deck: '#ddd8cf',
      water: '#38b2c9',
      foliage: '#557d3e',
    },
    triangleCount,
  };
}

export function buildHouse(spec: HouseSpec): BuiltHouseGeometry {
  if (spec.isMyHouse || spec.id === 'house-3') return buildMyHouseVilla(spec);
  if (spec.id === 'house-1') return buildHouseB(spec);
  if (spec.id === 'house-2') return buildHouseC(spec);
  if (spec.id === 'house-4') return buildHouseD(spec);
  if (spec.id === 'house-5') return buildHouseE(spec);
  if (spec.id === 'house-6') return buildHouseF(spec);
  if (spec.id === 'house-7') return buildHouseG(spec);
  if (spec.id === 'house-8') return buildHouseH(spec);
  const { w, d, h } = spec.footprint;
  const wallParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const winParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];

  const frontSign = spec.row === 'north' ? 1 : -1;
  const frontZ = frontSign * (d / 2);

  let roofSlopeRad = (15 * Math.PI) / 180;
  let roofBaseY = h;
  let roofSpanX = w - 1;
  let southCenterZ = d * 0.22;
  let southDepth = d * 0.45;

  if (spec.style === 'A') {
    wallParts.push(makeBox(w, h, d, 0, h / 2, 0));
    roofParts.push(makeBox(4.2, 0.25, 2.0, -2.5, 3.1, frontZ + frontSign * 0.9));
    trimParts.push(makeBox(0.25, 3.0, 0.25, -4.3, 1.5, frontZ + frontSign * 1.7));
    trimParts.push(makeBox(0.25, 3.0, 0.25, -0.7, 1.5, frontZ + frontSign * 1.7));
    const ridgeH = 2.4;
    roofParts.push(makeGablePrism(w + 0.8, d + 0.8, ridgeH, h));
    roofSlopeRad = Math.atan2(ridgeH, (d + 0.8) / 2);
    roofBaseY = h;
    southCenterZ = d * 0.24;
    southDepth = d * 0.46;

    for (const wy of [1.9, 4.7]) {
      for (const wx of [-4.2, -1.2, 1.8, 4.4]) {
        winParts.push(makeBox(1.5, 1.35, 0.14, wx, wy, frontZ + frontSign * 0.04));
      }
      for (const wx of [-3.6, 0, 3.6]) {
        winParts.push(makeBox(1.6, 1.3, 0.14, wx, wy, -frontZ - frontSign * 0.04));
      }
    }
  } else if (spec.style === 'B') {
    wallParts.push(makeBox(w, h, d, 0, h / 2, 0));
    const hipH = 1.9;
    roofParts.push(makeHipRoof(w, d, hipH, h));
    trimParts.push(makeBox(3.8, 0.25, 1.8, -3.2, 0.125, frontZ + frontSign * 0.9));
    roofSlopeRad = Math.atan2(hipH, d / 2);
    roofBaseY = h;
    roofSpanX = w - 2.6;
    southCenterZ = d * 0.24;
    southDepth = d * 0.42;

    for (const wx of [-4.8, -1.6, 1.6]) {
      winParts.push(makeBox(1.7, 1.4, 0.14, wx, 1.9, frontZ + frontSign * 0.04));
      winParts.push(makeBox(1.7, 1.4, 0.14, wx, 1.9, -frontZ - frontSign * 0.04));
    }
  } else if (spec.style === 'C') {
    wallParts.push(makeBox(w, h, d, 0, h / 2, 0));
    const pH = 0.65;
    roofParts.push(makeBox(w + 0.3, 0.3, d + 0.3, 0, h + 0.15, 0));
    wallParts.push(makeBox(w + 0.3, pH, 0.3, 0, h + pH / 2, d / 2));
    wallParts.push(makeBox(w + 0.3, pH, 0.3, 0, h + pH / 2, -d / 2));
    wallParts.push(makeBox(0.3, pH, d, -w / 2, h + pH / 2, 0));
    wallParts.push(makeBox(0.3, pH, d, w / 2, h + pH / 2, 0));
    trimParts.push(makeBox(5.2, 0.24, 1.6, -2.2, 3.2, frontZ + frontSign * 0.8));
    roofSlopeRad = (15 * Math.PI) / 180;
    roofBaseY = h + 0.3;
    roofSpanX = w - 1.6;
    southCenterZ = 0;
    southDepth = d - 2.0;

    winParts.push(makeBox(4.4, 2.2, 0.14, -2.4, 4.6, frontZ + frontSign * 0.04));
    winParts.push(makeBox(2.4, 2.0, 0.14, -3.2, 1.8, frontZ + frontSign * 0.04));
    winParts.push(makeBox(2.2, 2.0, 0.14, 3.2, 4.6, frontZ + frontSign * 0.04));
    for (const wx of [-3.0, 2.8]) {
      winParts.push(makeBox(2.6, 1.8, 0.14, wx, 4.5, -frontZ - frontSign * 0.04));
      winParts.push(makeBox(2.6, 1.8, 0.14, wx, 1.8, -frontZ - frontSign * 0.04));
    }
  } else {
    wallParts.push(makeBox(w, h, d * 0.62, 0, h / 2, -frontSign * (d * 0.19)));
    wallParts.push(makeBox(w * 0.45, h, d * 0.42, -w * 0.275, h / 2, frontSign * (d * 0.29)));
    const ridgeH = 2.1;
    roofParts.push(makeGablePrism(w + 0.7, d * 0.68, ridgeH, h, 0, -frontSign * (d * 0.19)));
    roofParts.push(makeGablePrism(w * 0.5, d * 0.48, ridgeH * 0.85, h, -w * 0.275, frontSign * (d * 0.29)));
    roofSlopeRad = Math.atan2(ridgeH, (d * 0.68) / 2);
    roofBaseY = h;
    roofSpanX = w - 1.4;
    southCenterZ = -frontSign * (d * 0.19) + d * 0.16;
    southDepth = d * 0.32;

    for (const wx of [-4.6, -2.0, 1.2, 4.4]) {
      winParts.push(makeBox(1.6, 1.5, 0.14, wx, 2.2, frontZ * 0.62 + frontSign * 0.04));
      winParts.push(makeBox(1.6, 1.5, 0.14, wx, 2.2, -frontZ - frontSign * 0.04));
    }
  }

  trimParts.push(makeBox(1.2, 2.3, 0.16, -2.4, 1.15, frontZ + frontSign * 0.05));
  trimParts.push(makeBox(3.4, 2.5, 0.16, 3.4, 1.25, frontZ + frontSign * 0.05));

  if (spec.hasEvCharger) {
    trimParts.push(makeBox(0.35, 0.55, 0.22, 5.4, 1.3, frontZ + frontSign * 0.12));
  }

  const localBoxX = spec.connectionBoxPos.x - spec.plotCenter.x;
  const localBoxZ = spec.connectionBoxPos.z - spec.plotCenter.z;
  trimParts.push(makeBox(0.5, 0.7, 0.3, localBoxX, 1.35, localBoxZ));

  const walls = safeMerge(wallParts);
  const roof = safeMerge(roofParts);
  const windows = safeMerge(winParts);
  const trim = safeMerge(trimParts);

  const panelMatrices = buildSolarPanelMatrices(
    spec,
    roofSlopeRad,
    roofBaseY,
    roofSpanX,
    southCenterZ,
    southDepth
  );

  const triangleCount =
    countTriangles(walls) +
    countTriangles(roof) +
    countTriangles(windows) +
    countTriangles(trim) +
    panelMatrices.length * 12;

  return {
    walls,
    roof,
    windows,
    trim,
    panelMatrices,
    triangleCount,
  };
}
