import type { GridForecastPoint } from '@shared/schemas/grid';

export interface HourlyReading {
  hour: string;
  carbonIntensity: number;
}

export interface ForecastEvaluation {
  modelMape: number;
  naiveMape: number;
  improvementPct: number;
  meetsTarget: boolean;
  sampleCount: number;
}

export interface SmartScheduleRecommendation {
  bestWindowStart: string;
  bestWindowEnd: string;
  bestAvgIntensity: number;
  peakWindowStart: string;
  peakWindowEnd: string;
  peakAvgIntensity: number;
  recommendedHours: string[];
}

/**
 * Mean Absolute Percentage Error (MAPE) in percent.
 * Ignores zero actuals to avoid division-by-zero.
 */
export function calculateMape(actual: readonly number[], predicted: readonly number[]): number {
  const n = Math.min(actual.length, predicted.length);
  if (n === 0) return 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < n; i++) {
    const a = actual[i];
    const p = predicted[i];
    if (a === undefined || p === undefined || a <= 0) continue;
    sum += Math.abs((a - p) / a);
    count += 1;
  }
  if (count === 0) return 0;
  return Number(((sum / count) * 100).toFixed(2));
}

/**
 * Naive persistence forecast: repeats the last observed reading for all future horizons.
 */
export function naivePersistenceForecast(history: readonly HourlyReading[], horizon: number): number[] {
  if (history.length === 0 || horizon <= 0) return [];
  const last = history[history.length - 1]!.carbonIntensity;
  return Array.from({ length: horizon }, () => last);
}

/**
 * R2 Diurnal-Seasonal + Exponentially-Weighted Level Forecasting Model.
 *
 * Uses observed historical readings to estimate:
 *  1. An exponentially weighted recent level (alpha = 0.35),
 *  2. Hourly diurnal multiplicative factors (capturing solar midday trough and evening peak),
 *  3. Optional blending with an upstream Electricity Maps v5 forecast when available.
 */
export function r2SeasonalForecast(
  history: readonly HourlyReading[],
  futureHours: readonly string[],
  apiSignal?: readonly number[]
): number[] {
  if (history.length === 0 || futureHours.length === 0) return [];

  // 1. Compute overall mean and hourly diurnal ratios from history
  const overallMean =
    history.reduce((acc, r) => acc + r.carbonIntensity, 0) / history.length || 1;

  const hourSums = new Array<number>(24).fill(0);
  const hourCounts = new Array<number>(24).fill(0);

  for (const r of history) {
    const h = new Date(r.hour).getUTCHours();
    hourSums[h] = (hourSums[h] ?? 0) + r.carbonIntensity;
    hourCounts[h] = (hourCounts[h] ?? 0) + 1;
  }

  const seasonalFactor = hourSums.map((sum, h) => {
    const c = hourCounts[h] ?? 0;
    return c > 0 ? sum / c / overallMean : 1;
  });

  // 2. Exponentially weighted deseasonalized level
  const alpha = 0.35;
  let level = overallMean;
  for (const r of history) {
    const h = new Date(r.hour).getUTCHours();
    const factor = seasonalFactor[h] || 1;
    const deseasonalized = r.carbonIntensity / factor;
    level = alpha * deseasonalized + (1 - alpha) * level;
  }

  // 3. Project each upcoming hour
  return futureHours.map((iso, idx) => {
    const h = new Date(iso).getUTCHours();
    const modelPred = level * (seasonalFactor[h] || 1);
    const signal = apiSignal?.[idx];
    const blended =
      typeof signal === 'number' && Number.isFinite(signal) && signal > 0
        ? 0.7 * signal + 0.3 * modelPred
        : modelPred;
    return Math.round(Math.max(1, blended));
  });
}

/**
 * Evaluate the R2 forecasting model vs Naive Persistence on held-out actual readings.
 * Splits history into train (all but last `holdoutHours`) and test (last `holdoutHours`).
 */
export function evaluateForecastModel(
  readings: readonly HourlyReading[],
  holdoutHours = 24
): ForecastEvaluation | null {
  if (readings.length < holdoutHours + 24) return null;

  const splitIdx = readings.length - holdoutHours;
  const train = readings.slice(0, splitIdx);
  const test = readings.slice(splitIdx);

  const actual = test.map((r) => r.carbonIntensity);
  const testHours = test.map((r) => r.hour);

  const modelPreds = r2SeasonalForecast(train, testHours);
  const naivePreds = naivePersistenceForecast(train, test.length);

  const modelMape = calculateMape(actual, modelPreds);
  const naiveMape = calculateMape(actual, naivePreds);
  const improvementPct =
    naiveMape > 0 ? Number((((naiveMape - modelMape) / naiveMape) * 100).toFixed(1)) : 0;

  return {
    modelMape,
    naiveMape,
    improvementPct,
    meetsTarget: modelMape <= 15,
    sampleCount: test.length,
  };
}

/**
 * Filter a forecast list to strictly upcoming 24 hourly points (hour >= current hour start).
 */
export function getUpcoming24hForecast(
  forecast: readonly GridForecastPoint[],
  nowMs: number = Date.now()
): GridForecastPoint[] {
  const thresholdMs = Math.floor(nowMs / 3_600_000) * 3_600_000;

  const sorted = [...forecast].sort(
    (a, b) => new Date(a.hour).getTime() - new Date(b.hour).getTime()
  );
  const upcoming = sorted.filter((pt) => new Date(pt.hour).getTime() >= thresholdMs);
  if (upcoming.length > 0) {
    return upcoming.slice(0, 24);
  }
  // If client clock is ahead of API server time, preserve the server-filtered 24h forecast
  return sorted.slice(0, 24);
}

/**
 * Compute optimal smart-appliance scheduling windows from upcoming 24-hour predictions.
 * Picks the lowest-carbon contiguous 2-hour window for heavy loads (EV, heater, washer)
 * and identifies the peak-carbon window to avoid.
 */
export function computeSmartSchedule(
  forecast: readonly GridForecastPoint[],
  windowHours = 2
): SmartScheduleRecommendation | null {
  if (forecast.length === 0) return null;
  const span = Math.min(windowHours, forecast.length);

  let bestStartIdx = 0;
  let bestAvg = Number.POSITIVE_INFINITY;
  let peakStartIdx = 0;
  let peakAvg = Number.NEGATIVE_INFINITY;

  for (let i = 0; i <= forecast.length - span; i++) {
    let sum = 0;
    for (let j = 0; j < span; j++) {
      sum += forecast[i + j]!.carbon_intensity;
    }
    const avg = sum / span;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStartIdx = i;
    }
    if (avg > peakAvg) {
      peakAvg = avg;
      peakStartIdx = i;
    }
  }

  const bestStartIso = forecast[bestStartIdx]!.hour;
  const bestEndIso = new Date(
    new Date(forecast[bestStartIdx + span - 1]!.hour).getTime() + 3_600_000
  ).toISOString();

  const peakStartIso = forecast[peakStartIdx]!.hour;
  const peakEndIso = new Date(
    new Date(forecast[peakStartIdx + span - 1]!.hour).getTime() + 3_600_000
  ).toISOString();

  const recommendedHours = forecast
    .slice(bestStartIdx, bestStartIdx + span)
    .map((pt) => pt.hour);

  return {
    bestWindowStart: bestStartIso,
    bestWindowEnd: bestEndIso,
    bestAvgIntensity: Math.round(bestAvg),
    peakWindowStart: peakStartIso,
    peakWindowEnd: peakEndIso,
    peakAvgIntensity: Math.round(peakAvg),
    recommendedHours,
  };
}
