/**
 * Sun azimuth & elevation calculation for Colony 3D lighting.
 * Reuses getSunPosition() from src/features/solar/sunPosition.ts without editing it.
 */

function getSunPosition(date: Date): { subsolarLat: number; subsolarLon: number; declinationRad: number } {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - start) / 86_400_000) + 1;
  const declDeg = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  let subsolarLon = (12 - utcHours) * 15;
  while (subsolarLon > 180) subsolarLon -= 360;
  while (subsolarLon < -180) subsolarLon += 360;
  return {
    subsolarLat: declDeg,
    subsolarLon,
    declinationRad: (declDeg * Math.PI) / 180,
  };
}

export interface SunAngles {
  /** Compass azimuth in degrees clockwise from North (0 = N, 90 = E, 180 = S, 270 = W). */
  azimuthDeg: number;
  /** Elevation above the horizon in degrees (-90..90). */
  elevationDeg: number;
  /** True when sun is above civil twilight (-4 deg). */
  isDay: boolean;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Computes solar azimuth (0..360 deg, clockwise from North) and elevation (-90..90 deg)
 * for a given Date and observer latitude/longitude (degrees).
 */
export function sunAzimuthElevation(date: Date, latDeg: number, lonDeg: number): SunAngles {
  const { subsolarLat, subsolarLon, declinationRad } = getSunPosition(date);

  const lat = latDeg * DEG2RAD;
  const decl = declinationRad; // matches subsolarLat * DEG2RAD
  // Hour angle H = observer longitude - subsolar longitude (positive in afternoon / west)
  let hourAngleDeg = lonDeg - subsolarLon;
  while (hourAngleDeg > 180) hourAngleDeg -= 360;
  while (hourAngleDeg < -180) hourAngleDeg += 360;
  const H = hourAngleDeg * DEG2RAD;

  const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const clampedSinAlt = Math.max(-1, Math.min(1, sinAlt));
  const alt = Math.asin(clampedSinAlt);

  const cosAlt = Math.cos(alt);
  let azimuthDeg = 180;
  if (Math.abs(cosAlt) > 1e-6) {
    // Azimuth from North:
    // sin(Az) = -cos(decl) * sin(H) / cos(alt)
    // cos(Az) = (sin(decl) - sin(lat) * sin(alt)) / (cos(lat) * cos(alt))
    const sinAz = (-Math.cos(decl) * Math.sin(H)) / cosAlt;
    const cosAz = (Math.sin(decl) - Math.sin(lat) * Math.sin(alt)) / (Math.max(1e-6, Math.cos(lat)) * cosAlt);
    azimuthDeg = (Math.atan2(sinAz, cosAz) * RAD2DEG + 360) % 360;
  } else {
    // Sun directly overhead
    azimuthDeg = subsolarLat >= latDeg ? 0 : 180;
  }

  const elevationDeg = alt * RAD2DEG;
  return {
    azimuthDeg: Number(azimuthDeg.toFixed(2)),
    elevationDeg: Number(elevationDeg.toFixed(2)),
    isDay: elevationDeg > -4,
  };
}

/**
 * Converts azimuth (deg clockwise from North, where -Z is North and +X is East)
 * and elevation (deg) into a 3D unit vector pointing toward the sun.
 */
export function sunDirectionVector(azimuthDeg: number, elevationDeg: number): { x: number; y: number; z: number } {
  const az = azimuthDeg * DEG2RAD;
  const el = Math.max(8, elevationDeg) * DEG2RAD; // keep shadow light slightly above horizon
  const cosEl = Math.cos(el);
  return {
    x: cosEl * Math.sin(az),
    y: Math.sin(el),
    z: -cosEl * Math.cos(az),
  };
}

export interface SkyPalette {
  skyHex: string;
  fogHex: string;
  sunColorHex: string;
  sunIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  nightFactor: number; // 0 = full day, 1 = full night
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Blends sky, fog, and sun lighting smoothly from elevationDeg:
 * Day (#9ec5e8), golden hour (#f3b777), night (#0b1020).
 */
export function computeSkyPalette(elevationDeg: number): SkyPalette {
  const DAY_SKY = '#9ec5e8';
  const GOLDEN_SKY = '#f3b777';
  const NIGHT_SKY = '#0b1020';

  if (elevationDeg >= 22) {
    return {
      skyHex: DAY_SKY,
      fogHex: '#253140',
      sunColorHex: '#fff7e6',
      sunIntensity: 2.1,
      hemiSkyHex: '#cde4f7',
      hemiGroundHex: '#3c4c35',
      hemiIntensity: 0.78,
      nightFactor: 0,
    };
  }

  if (elevationDeg >= 4) {
    // Golden hour transition (4..22 deg)
    const t = (elevationDeg - 4) / 18;
    return {
      skyHex: lerpHex(GOLDEN_SKY, DAY_SKY, t),
      fogHex: lerpHex('#322926', '#253140', t),
      sunColorHex: lerpHex('#ffbe78', '#fff7e6', t),
      sunIntensity: lerp(1.3, 2.1, t),
      hemiSkyHex: lerpHex('#f3b777', '#cde4f7', t),
      hemiGroundHex: '#353830',
      hemiIntensity: lerp(0.55, 0.78, t),
      nightFactor: lerp(0.35, 0, t),
    };
  }

  if (elevationDeg >= -6) {
    // Dusk / dawn (-6..4 deg)
    const t = (elevationDeg + 6) / 10;
    return {
      skyHex: lerpHex(NIGHT_SKY, GOLDEN_SKY, t),
      fogHex: lerpHex('#0e1118', '#322926', t),
      sunColorHex: lerpHex('#6a82b5', '#ffbe78', t),
      sunIntensity: lerp(0.35, 1.3, t),
      hemiSkyHex: lerpHex('#1e2a4a', '#f3b777', t),
      hemiGroundHex: lerpHex('#12151c', '#353830', t),
      hemiIntensity: lerp(0.35, 0.55, t),
      nightFactor: lerp(1, 0.35, t),
    };
  }

  // Full night
  return {
    skyHex: NIGHT_SKY,
    fogHex: '#0e1118',
    sunColorHex: '#8ba4d6',
    sunIntensity: 0.35,
    hemiSkyHex: '#1f2d52',
    hemiGroundHex: '#11141c',
    hemiIntensity: 0.38,
    nightFactor: 1,
  };
}
