/**
 * Camera preset targets, orbit clamping, and Auto quality step-down logic.
 */

import { COLONY_BOUNDS } from './layout';
import type { CameraPreset, ColonyQuality, ResolvedQuality, Vec3Tuple } from './types';

export const CAMERA_LIMITS = {
  fov: 35,
  minPolarDeg: 25,
  maxPolarDeg: 75,
  minDistance: 35,
  maxDistance: 170,
  dampingFactor: 0.08,
  glideDurationMs: 900,
  panMinX: -COLONY_BOUNDS.halfW + 10,
  panMaxX: COLONY_BOUNDS.halfW - 10,
  panMinZ: -COLONY_BOUNDS.halfD + 8,
  panMaxZ: COLONY_BOUNDS.halfD - 8,
};

export interface CameraGoal {
  position: Vec3Tuple;
  target: Vec3Tuple;
}

const DEG2RAD = Math.PI / 180;

/**
 * Builds a camera position from spherical coordinates around a target.
 */
export function sphericalToPosition(
  target: Vec3Tuple,
  distance: number,
  azimuthDeg: number,
  polarDeg: number
): Vec3Tuple {
  const clampedDist = clampCameraDistance(distance);
  const clampedPolar = clampPolarDeg(polarDeg) * DEG2RAD;
  const az = azimuthDeg * DEG2RAD;
  const sinP = Math.sin(clampedPolar);
  return {
    x: target.x + clampedDist * sinP * Math.sin(az),
    y: target.y + clampedDist * Math.cos(clampedPolar),
    z: target.z + clampedDist * sinP * Math.cos(az),
  };
}

export function clampPolarDeg(polarDeg: number): number {
  return Math.max(CAMERA_LIMITS.minPolarDeg, Math.min(CAMERA_LIMITS.maxPolarDeg, polarDeg));
}

export function clampCameraDistance(distance: number): number {
  return Math.max(CAMERA_LIMITS.minDistance, Math.min(CAMERA_LIMITS.maxDistance, distance));
}

export function clampPanTarget(target: Vec3Tuple): Vec3Tuple {
  return {
    x: Math.max(CAMERA_LIMITS.panMinX, Math.min(CAMERA_LIMITS.panMaxX, target.x)),
    y: Math.max(0, Math.min(12, target.y)),
    z: Math.max(CAMERA_LIMITS.panMinZ, Math.min(CAMERA_LIMITS.panMaxZ, target.z)),
  };
}

export function getPresetCameraGoal(preset: CameraPreset): CameraGoal {
  switch (preset) {
    case 'my-house': {
      const target = { x: 13, y: 2.5, z: -20.5 };
      return {
        target,
        position: sphericalToPosition(target, 42, 32, 54),
      };
    }
    case 'ev-stations':
    case 'ev-maple': {
      const target = { x: 65, y: 2.0, z: -20.5 };
      return {
        target,
        position: sphericalToPosition(target, 48, 40, 56),
      };
    }
    case 'ev-palm': {
      const target = { x: -65, y: 2.0, z: 20.5 };
      return {
        target,
        position: sphericalToPosition(target, 48, -35, 56),
      };
    }
    case 'grid': {
      const target = { x: -65, y: 2.5, z: -20.5 };
      return {
        target,
        position: sphericalToPosition(target, 52, -32, 56),
      };
    }
    case 'overview':
    default: {
      const target = { x: 0, y: 0, z: 0 };
      return {
        target,
        position: sphericalToPosition(target, 125, 35, 58),
      };
    }
  }
}

export function getFocusNodeCameraGoal(center: { x: number; z: number }): CameraGoal {
  const target = clampPanTarget({ x: center.x, y: 2.2, z: center.z });
  return {
    target,
    position: sphericalToPosition(target, 38, 35, 55),
  };
}

/**
 * Evaluates quality level: in 'auto' mode, if average frame time over 2 s exceeds 24 ms, steps down to 'low'.
 */
export function evaluateQualityStep(
  requested: ColonyQuality | 'auto',
  avgFrameTimeMs: number,
  currentResolved: ResolvedQuality = 'high'
): ResolvedQuality {
  if (requested === 'low') return 'low';
  if (requested === 'high') return 'high';
  if (avgFrameTimeMs > 24) return 'low';
  return currentResolved;
}
