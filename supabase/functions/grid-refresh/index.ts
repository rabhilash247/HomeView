import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient } from '../_shared/auth.ts';
import { requireEnv } from '../_shared/env.ts';

const EM_V5_BASE = 'https://api.electricitymaps.com/v5';
const EM_V3_BASE = 'https://api.electricitymaps.com/v3';
const MAINLAND_INDIA_ZONE = 'IN';

interface EmForecastItem {
  carbonIntensity?: number;
  value?: number;
  datetime: string;
}

interface EmV5ForecastResponse {
  zone?: string;
  forecast?: EmForecastItem[];
  data?: EmForecastItem[];
}

interface EmPowerBreakdown {
  renewablePercentage?: number;
  fossilFreePercentage?: number;
  powerProductionTotal?: number;
  powerProductionBreakdown?: Record<string, number | null>;
}

async function fetchJson<T>(url: string, apiKey: string): Promise<{ ok: boolean; status: number; data: T | null }> {
  const res = await fetch(url, {
    headers: { 'auth-token': apiKey },
  });
  if (!res.ok) {
    return { ok: false, status: res.status, data: null };
  }
  return { ok: true, status: res.status, data: (await res.json()) as T };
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

function normalizeForecastItems(payload: EmV5ForecastResponse | null): EmForecastItem[] {
  const raw = payload?.forecast ?? payload?.data ?? [];
  const currentHourMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  return raw
    .filter((item) => {
      const intensity = item.carbonIntensity ?? item.value;
      const ts = Date.parse(item.datetime);
      return typeof intensity === 'number' && Number.isFinite(intensity) && Number.isFinite(ts) && ts >= currentHourMs;
    })
    .sort((a, b) => Date.parse(a.datetime) - Date.parse(b.datetime))
    .slice(0, 24);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const apiKey = requireEnv('ELECTRICITY_MAPS_API_KEY');
    const supabase = createServiceClient();

    // Always refresh Mainland India (IN) via Electricity Maps v5 forecast endpoint
    const zone = MAINLAND_INDIA_ZONE;

    const [forecastRes, breakdownRes] = await Promise.all([
      fetchJson<EmV5ForecastResponse>(
        `${EM_V5_BASE}/carbon-intensity/forecasts/latest?zone=${encodeURIComponent(zone)}`,
        apiKey
      ),
      fetchJson<EmPowerBreakdown>(
        `${EM_V3_BASE}/power-breakdown/latest?zone=${encodeURIComponent(zone)}`,
        apiKey
      ),
    ]);

    if (!forecastRes.ok || !forecastRes.data) {
      return jsonResponse(
        {
          status: 'unavailable',
          zone,
          message: `Electricity Maps v5 forecast request failed (HTTP ${forecastRes.status}).`,
        },
        502
      );
    }

    const upcoming = normalizeForecastItems(forecastRes.data);
    if (upcoming.length === 0) {
      return jsonResponse(
        {
          status: 'unavailable',
          zone,
          message: 'No upcoming 24-hour forecast points returned by Electricity Maps v5.',
        },
        502
      );
    }

    const fetchedAt = new Date().toISOString();
    const breakdown = breakdownRes.data;
    const dominant = findDominantSource(breakdown?.powerProductionBreakdown);
    const totalGw =
      typeof breakdown?.powerProductionTotal === 'number'
        ? Number((breakdown.powerProductionTotal / 1000).toFixed(1))
        : null;
    const renewable = Math.round(breakdown?.renewablePercentage ?? 0);
    const carbonFree = Math.round(breakdown?.fossilFreePercentage ?? 0);

    const rows = upcoming.map((item) => ({
      grid_zone: zone,
      hour: item.datetime,
      carbon_intensity: Math.round(item.carbonIntensity ?? item.value ?? 0),
      renewable_percent: renewable,
      carbon_free_percent: carbonFree,
      dominant_source: dominant,
      total_generation_gw: totalGw,
      is_preliminary: true,
      fetched_at: fetchedAt,
    }));

    const { error: upsertErr } = await supabase
      .from('grid_forecast')
      .upsert(rows, { onConflict: 'grid_zone,hour' });

    if (upsertErr) throw upsertErr;

    return jsonResponse({
      status: 'ok',
      zone,
      points: rows.length,
      fetched_at: fetchedAt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return jsonResponse({ status: 'error', message }, 500);
  }
});
