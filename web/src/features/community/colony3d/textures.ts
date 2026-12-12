/**
 * Procedural runtime Canvas textures (max 512 px, zero external assets).
 * Provides realistic turf, asphalt, wood planks, stone pavers, roof tiles, solar cells, and warning sign.
 */

import * as THREE from 'three';
import { createSeededRng } from './layout';

export interface ColonyTextureSet {
  grass: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  warningSign: THREE.CanvasTexture;
  solarCell: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  stonePaver: THREE.CanvasTexture;
  roofRib: THREE.CanvasTexture;
}

function makeCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function createGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(1001);

  ctx.fillStyle = '#5c8345';
  ctx.fillRect(0, 0, size, size);

  const greens = ['#52793d', '#668f4d', '#4b7037'];
  for (let i = 0; i < 80; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 24 + rng() * 64;
    ctx.fillStyle = greens[i % greens.length] ?? '#61934a';
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#749e58' : '#436431';
    ctx.fillRect(rng() * size, rng() * size, 2, 4);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(2002);

  ctx.fillStyle = '#383b40';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const shade = 46 + Math.floor(rng() * 28);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(235,235,232,0.5)';
  ctx.fillRect(0, 18, size, 4);
  ctx.fillRect(0, size - 22, size, 4);

  ctx.fillStyle = '#e5e7eb';
  const dashW = 72;
  const gapW = 56;
  for (let x = 16; x < size; x += dashW + gapW) {
    ctx.fillRect(x, size / 2 - 4, dashW, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(14, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(3103);

  ctx.fillStyle = '#d4c4b0';
  ctx.fillRect(0, 0, size, size);

  // Horizontal timber planks with subtle tone variation & seam lines
  const plankH = 24;
  for (let y = 0; y < size; y += plankH) {
    const v = 195 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgb(${v},${Math.round(v * 0.92)},${Math.round(v * 0.82)})`;
    ctx.fillRect(0, y, size, plankH - 2);
    // Fine grain streaks
    ctx.fillStyle = 'rgba(80,52,30,0.12)';
    for (let g = 0; g < 6; g++) {
      ctx.fillRect(0, y + 3 + g * 3, size, 1);
    }
    // Dark seam between planks
    ctx.fillStyle = 'rgba(45,30,18,0.38)';
    ctx.fillRect(0, y + plankH - 2, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStonePaverTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(4204);

  ctx.fillStyle = '#e2dfd9';
  ctx.fillRect(0, 0, size, size);

  const tile = 32;
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const v = 216 + Math.floor(rng() * 24);
      ctx.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }
  ctx.strokeStyle = 'rgba(90,86,80,0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= size; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoofRibTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dcdad6';
  ctx.fillRect(0, 0, size, size);

  // Standing-seam / corrugated tile ribs
  for (let x = 0; x < size; x += 14) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 2, 0, 2, size);
  }
  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWarningSignTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(size / 2, 28);
  ctx.lineTo(size - 28, size - 28);
  ctx.lineTo(28, size - 28);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(size * 0.54, 72);
  ctx.lineTo(size * 0.40, 142);
  ctx.lineTo(size * 0.52, 142);
  ctx.lineTo(size * 0.45, 204);
  ctx.lineTo(size * 0.62, 126);
  ctx.lineTo(size * 0.50, 126);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSolarPanelTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#0f2544');
  grad.addColorStop(0.5, '#193b68');
  grad.addColorStop(1, '#0d1e38');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(206, 226, 250, 0.42)';
  ctx.lineWidth = 1.8;
  for (let c = 1; c < 6; c++) {
    const x = (c / 6) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let r = 1; r < 10; r++) {
    const y = (r / 10) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, size - 7, size - 7);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createColonyTextures(): ColonyTextureSet {
  return {
    grass: createGrassTexture(),
    asphalt: createAsphaltTexture(),
    warningSign: createWarningSignTexture(),
    solarCell: createSolarPanelTexture(),
    woodPlank: createWoodPlankTexture(),
    stonePaver: createStonePaverTexture(),
    roofRib: createRoofRibTexture(),
  };
}

export function disposeColonyTextures(set: ColonyTextureSet | null): void {
  if (!set) return;
  set.grass.dispose();
  set.asphalt.dispose();
  set.warningSign.dispose();
  set.solarCell.dispose();
  set.woodPlank.dispose();
  set.stonePaver.dispose();
  set.roofRib.dispose();
}
