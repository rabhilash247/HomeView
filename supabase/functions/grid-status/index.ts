import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';

const EM_V5_BASE = 'https://api.electricitymaps.com/v5';
const EM_V3_BASE = 'https://api.electricitymaps.com/v3';
const MAINLAND_INDIA_ZONE = 'IN';

interface EmPoint {
  carbonIntensity?: number;
  value?: number;
  datetime: string;
}

interface EmV5ForecastResponse {
  zone?: string;
  forecast?: EmPoint[];
  data?: EmPoint[];
}

interface EmV3HistoryResponse {
  zone?: string;
  history?: EmPoint[];
}

interface EmPowerBreakdown {
  renewablePercentage?: number;
  fossilFreePercentage?: number;
  powerProductionTotal?: number;
  powerProductionBreakdown?: Record<string, number | null>;
}

function findDominantSource(breakdown?: Record<string, number | null>): string | null {
  if (!breakdown) return null;
  let bestKey: string | null = null;
  let bestVal = -1;
  for (const [k, v] of Object.entries(breakdown)) {
    if (typeof v === 'number' && v > bestVal) {
      bestVal = v;
      bestKey = k;
    }
  }
  return bestKey ? bestKey.charAt(0).toUpperCase() + bestKey.slice(1) : null;
}

/**
 * R2 Diurnal-Seasonal + Exponentially-Weighted Level Forecasting Model
 * applied to live Electricity Maps historical readings when the paid v5 forecast
 * endpoint is restricted on the API key tier.
 */
function buildR2ForecastFromHistory(
  history: EmPoint[],
  zone: string,
  meta: {
    renewable: number;
    carbonFree: number;
    dominant: string | null;
    totalGw: number | null;
    fetchedAt: string;
  }
) {
  const valid = history
    .map((p) => ({
      hour: p.datetime,
      val: p.carbonIntensity ?? p.value ?? NaN,
      ts: Date.parse(p.datetime),
    }))
    .filter((p) => Number.isFinite(p.val) && p.val > 0 && Number.isFinite(p.ts))
    .sort((a, b) => a.ts - b.ts);

  if (valid.length === 0) return [];

  const mean = valid.reduce((s, p) => s + p.val, 0) / valid.length;
  const hourSums = new Array<number>(24).fill(0);
  const hourCounts = new Array<number>(24).fill(0);
  for (const p of valid) {
    const h = new Date(p.ts).getUTCHours();
    hourSums[h] += p.val;
    hourCounts[h] += 1;
  }
  const factors = hourSums.map((sum, h) => (hourCounts[h] > 0 ? sum / hourCounts[h] / mean : 1));

  // Exponentially weighted deseasonalized level
  const alpha = 0.35;
  let level = mean;
  for (const p of valid) {
    const h = new Date(p.ts).getUTCHours();
    const f = factors[h] || 1;
    level = alpha * (p.val / f) + (1 - alpha) * level;
  }

  const startHourMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  return Array.from({ length: 24 }, (_, idx) => {
    const dt = new Date(startHourMs + idx * 3_600_000);
    const h = dt.getUTCHours();
    const predicted = Math.round(Math.max(1, level * (factors[h] || 1)));
    return {
      grid_zone: zone,
      hour: dt.toISOString(),
      carbon_intensity: predicted,
      renewable_percent: meta.renewable,
      carbon_free_percent: meta.carbonFree,
      dominant_source: meta.dominant,
      total_generation_gw: meta.totalGw,
      is_preliminary: true,
      fetched_at: meta.fetchedAt,
    };
  });
}

async function fetchLiveForecast(zone: string, apiKey: string) {
  const fetchedAt = new Date().toISOString();

  // Fetch optional live power breakdown for Live Grid Status card
  let renewable = 0;
  let carbonFree = 0;
  let dominant: string | null = null;
  let totalGw: number | null = null;
  try {
    const brRes = await fetch(
      `${EM_V3_BASE}/power-breakdown/latest?zone=${encodeURIComponent(zone)}`,
      { headers: { 'auth-token': apiKey } }
    );
    if (brRes.ok) {
      const br = (await brRes.json()) as EmPowerBreakdown;
      renewable = Math.round(br.renewablePercentage ?? 0);
      carbonFree = Math.round(br.fossilFreePercentage ?? 0);
      dominant = findDominantSource(br.powerProductionBreakdown);
      totalGw =
        typeof br.powerProductionTotal === 'number'
          ? Number((br.powerProductionTotal / 1000).toFixed(1))
          : null;
    }
  } catch {
    // non-fatal
  }

  // 1. Primary: Electricity Maps API v5 forecast endpoint
  const v5Res = await fetch(
    `${EM_V5_BASE}/carbon-intensity/forecasts/latest?zone=${encodeURIComponent(zone)}&horizonHours=24`,
    { headers: { 'auth-token': apiKey } }
  );

  if (v5Res.ok) {
    const payload = (await v5Res.json()) as EmV5ForecastResponse;
    const raw = payload.forecast ?? payload.data ?? [];
    const currentHourMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
    const sorted = raw
      .filter((item) => {
        const val = item.carbonIntensity ?? item.value;
        const ts = Date.parse(item.datetime);
        return typeof val === 'number' && Number.isFinite(val) && Number.isFinite(ts);
      })
      .sort((a, b) => Date.parse(a.datetime) - Date.parse(b.datetime));

    const upcoming = sorted.filter((i) => Date.parse(i.datetime) >= currentHourMs);
    const chosen = (upcoming.length > 0 ? upcoming : sorted).slice(0, 24);
    if (chosen.length > 0) {
      return {
        source: 'electricitymaps_v5_forecast',
        rows: chosen.map((item) => ({
          grid_zone: zone,
          hour: item.datetime,
          carbon_intensity: Math.round(item.carbonIntensity ?? item.value ?? 0),
          renewable_percent: renewable,
          carbon_free_percent: carbonFree,
          dominant_source: dominant,
          total_generation_gw: totalGw,
          is_preliminary: true,
          fetched_at: fetchedAt,
        })),
      };
    }
  }

  const v5ErrorText = await v5Res.text().catch(() => '');
  console.log(`Electricity Maps v5 forecast returned ${v5Res.status}: ${v5ErrorText.slice(0, 200)}`);

  // 2. Fallback: Live Electricity Maps v3 history -> R2 Diurnal-Seasonal Forecasting Model
  const histRes = await fetch(
    `${EM_V3_BASE}/carbon-intensity/history?zone=${encodeURIComponent(zone)}`,
    { headers: { 'auth-token': apiKey } }
  );

  if (histRes.ok) {
    const histPayload = (await histRes.json()) as EmV3HistoryResponse;
    const rows = buildR2ForecastFromHistory(histPayload.history ?? [], zone, {
      renewable,
      carbonFree,
      dominant,
      totalGw,
      fetchedAt,
    });
    if (rows.length > 0) {
      return {
        source: 'electricitymaps_history_r2_model',
        rows,
      };
    }
  }

  const histErrorText = await histRes.text().catch(() => '');
  throw new Error(
    `Electricity Maps API error (v5: HTTP ${v5Res.status}, history: HTTP ${histRes.status}). ${
      v5ErrorText || histErrorText
    }`.trim()
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { userClient } = await requireAuthenticatedUser(req);
    const body = await req.json().catch(() => ({}));
    const requestedZone =
      typeof body?.grid_zone === 'string' && body.grid_zone.trim()
        ? body.grid_zone.trim()
        : MAINLAND_INDIA_ZONE;

    const forecastZone = requestedZone.startsWith('IN') ? MAINLAND_INDIA_ZONE : requestedZone;
    const currentHourIso = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000).toISOString();

    const { data: cached, error: cacheErr } = await userClient
      .from('grid_forecast')
      .select(
        'hour, carbon_intensity, renewable_percent, carbon_free_percent, dominant_source, total_generation_gw, is_preliminary, fetched_at'
      )
      .eq('grid_zone', forecastZone)
      .gte('hour', currentHourIso)
      .order('hour', { ascending: true })
      .limit(24);

    if (cacheErr) throw cacheErr;

    if (cached && cached.length >= 12) {
      return jsonResponse({
        status: 'ok',
        grid_zone: forecastZone,
        zone_name: forecastZone === 'IN' ? 'Mainland India (IN)' : forecastZone,
        current: cached[0],
        forecast: cached,
      });
    }

    const apiKey = Deno.env.get('ELECTRICITY_MAPS_API_KEY')?.trim();
    if (!apiKey) {
      return jsonResponse({
        status: 'unavailable',
        grid_zone: forecastZone,
        zone_name: forecastZone === 'IN' ? 'Mainland India (IN)' : forecastZone,
        current: null,
        forecast: [],
        message: 'ELECTRICITY_MAPS_API_KEY is not configured in Supabase Edge Function Secrets.',
      });
    }

    const { rows: liveRows, source } = await fetchLiveForecast(forecastZone, apiKey);

    const serviceClient = createServiceClient();
    await serviceClient.from('grid_forecast').upsert(liveRows, { onConflict: 'grid_zone,hour' });

    return jsonResponse({
      status: 'ok',
      source,
      grid_zone: forecastZone,
      zone_name: forecastZone === 'IN' ? 'Mainland India (IN)' : forecastZone,
      current: liveRows[0],
      forecast: liveRows,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch carbon intensity forecast';
    // Return 200 with structured unavailable payload so the UI shows the exact diagnostic message
    return jsonResponse({
      status: 'unavailable',
      message,
      current: null,
      forecast: [],
    });
  }
});
