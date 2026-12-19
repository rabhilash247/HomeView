import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateMape,
  computeSmartSchedule,
  evaluateForecastModel,
  getUpcoming24hForecast,
  type HourlyReading,
} from './r2ForecastModel.ts';
import type { GridForecastPoint } from '../../../../shared/schemas/grid.ts';

// Deterministic Mainland India (IN) diurnal test series (7 days = 168h) for held-out evaluation
function buildIndiaDiurnalSeries(days: number): HourlyReading[] {
  const start = Date.UTC(2026, 11, 12, 0, 0, 0);
  const readings: HourlyReading[] = [];
  for (let d = 0; d < days; d++) {
    for (let h = 0; h < 24; h++) {
      // Solar trough around 06:00-10:00 UTC (11:30-15:30 IST), evening peak around 14:00-17:00 UTC
      const diurnal =
        560 - 140 * Math.exp(-Math.pow((h - 7.5) / 3.2, 2)) + 85 * Math.exp(-Math.pow((h - 15) / 2.6, 2));
      const dayDrift = (d - days / 2) * 3.5;
      const smallNoise = ((d * 13 + h * 7) % 11) - 5;
      readings.push({
        hour: new Date(start + (d * 24 + h) * 3_600_000).toISOString(),
        carbonIntensity: Math.round(diurnal + dayDrift + smallNoise),
      });
    }
  }
  return readings;
}

test('calculateMape computes exact percentage error', () => {
  const mape = calculateMape([500, 400], [525, 380]);
  // |500-525|/500 = 5%, |400-380|/400 = 5% -> avg 5.0%
  assert.equal(mape, 5);
});

test('R2 forecasting model achieves MAPE <= 15% and outperforms naive persistence on held-out 24h', () => {
  const readings = buildIndiaDiurnalSeries(7);
  const result = evaluateForecastModel(readings, 24);
  assert.ok(result, 'evaluation should return metrics');
  assert.equal(result.sampleCount, 24);
  assert.ok(
    result.modelMape <= 15,
    `Expected model MAPE <= 15%, got ${result.modelMape}%`
  );
  assert.ok(
    result.modelMape < result.naiveMape,
    `Expected model MAPE (${result.modelMape}%) < naive MAPE (${result.naiveMape}%)`
  );
  assert.equal(result.meetsTarget, true);
});

test('getUpcoming24hForecast keeps strictly upcoming 24 hourly points', () => {
  const now = Date.UTC(2026, 11, 19, 5, 30, 0);
  const points: GridForecastPoint[] = Array.from({ length: 30 }, (_, idx) => ({
    hour: new Date(Date.UTC(2026, 11, 19, 2 + idx, 0, 0)).toISOString(),
    carbon_intensity: 450 + idx * 5,
    renewable_percent: 30,
    carbon_free_percent: 35,
    fetched_at: new Date(now).toISOString(),
  }));

  const upcoming = getUpcoming24hForecast(points, now);
  assert.equal(upcoming.length, 24);
  assert.equal(upcoming[0]!.hour, new Date(Date.UTC(2026, 11, 19, 5, 0, 0)).toISOString());
});

test('computeSmartSchedule selects lowest-carbon window for appliance scheduling', () => {
  const start = Date.UTC(2026, 11, 19, 5, 0, 0);
  const intensities = [550, 520, 410, 380, 390, 480, 610, 640];
  const points: GridForecastPoint[] = intensities.map((val, idx) => ({
    hour: new Date(start + idx * 3_600_000).toISOString(),
    carbon_intensity: val,
    renewable_percent: 30,
    carbon_free_percent: 35,
    fetched_at: new Date(start).toISOString(),
  }));

  const schedule = computeSmartSchedule(points, 2);
  assert.ok(schedule);
  assert.equal(schedule.bestAvgIntensity, 385);
  assert.equal(schedule.peakAvgIntensity, 625);
  assert.equal(schedule.recommendedHours.length, 2);
});
