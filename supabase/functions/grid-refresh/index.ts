import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient } from '../_shared/auth.ts';
import { requireEnv } from '../_shared/env.ts';

const EM_BASE = 'https://api.electricitymaps.com/v3';

interface EmCarbonLatest {
  carbonIntensity?: number;
  datetime?: string;
  isEstimated?: boolean;
}

interface EmPowerBreakdown {
  renewablePercentage?: number;
  fossilFreePercentage?: number;
  powerProductionTotal?: number;
  powerProductionBreakdown?: Record<string, number | null>;
}

interface EmForecastItem {
  carbonIntensity: number;
  datetime: string;
}

async function fetchJson<T>(path: string, apiKey: string): Promise<T | null> {
  const res = await fetch(`${EM_BASE}${path}`, {
    headers: { 'auth-token': apiKey },
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const apiKey = requireEnv('ELECTRICITY_MAPS_API_KEY');
    const supabase = createServiceClient();

    const { data: homeZones, error: zonesError } = await supabase
      .from('homes')
      .select('grid_zone');

    if (zonesError) throw zonesError;

    const distinctZones = Array.from(
      new Set((homeZones ?? []).map((r: { grid_zone: string }) => r.grid_zone).filter(Boolean))
    );

    const updated: string[] = [];
    const failed: string[] = [];

    for (const zone of distinctZones) {
      const [latest, breakdown, forecastRes] = await Promise.all([
        fetchJson<EmCarbonLatest>(`/carbon-intensity/latest?zone=${encodeURIComponent(zone)}`, apiKey),
        fetchJson<EmPowerBreakdown>(`/power-breakdown/latest?zone=${encodeURIComponent(zone)}`, apiKey),
        fetchJson<{ forecast?: EmForecastItem[] }>(
          `/carbon-intensity/forecast?zone=${encodeURIComponent(zone)}`,
          apiKey
        ),
      ]);

      if (!latest?.carbonIntensity) {
        failed.push(zone);
        continue;
      }

      const fetchedAt = new Date().toISOString();
      const dominant = findDominantSource(breakdown?.powerProductionBreakdown);
      const totalGw =
        typeof breakdown?.powerProductionTotal === 'number'
          ? Number((breakdown.powerProductionTotal / 1000).toFixed(1))
          : null;

      const renewable = breakdown?.renewablePercentage ?? 0;
      const carbonFree = breakdown?.fossilFreePercentage ?? 0;

      const rows = (forecastRes?.forecast ?? []).slice(0, 24).map((item) => ({
        grid_zone: zone,
        hour: item.datetime,
        carbon_intensity: Math.round(item.carbonIntensity),
        renewable_percent: Math.round(renewable),
        carbon_free_percent: Math.round(carbonFree),
        dominant_source: dominant,
        total_generation_gw: totalGw,
        is_preliminary: Boolean(latest.isEstimated),
        fetched_at: fetchedAt,
      }));

      if (rows.length === 0) {
        rows.push({
          grid_zone: zone,
          hour: latest.datetime ?? fetchedAt,
          carbon_intensity: Math.round(latest.carbonIntensity),
          renewable_percent: Math.round(renewable),
          carbon_free_percent: Math.round(carbonFree),
          dominant_source: dominant,
          total_generation_gw: totalGw,
          is_preliminary: Boolean(latest.isEstimated),
          fetched_at: fetchedAt,
        });
      }

      const { error: upsertErr } = await supabase
        .from('grid_forecast')
        .upsert(rows, { onConflict: 'grid_zone,hour' });

      if (upsertErr) {
        failed.push(zone);
      } else {
        updated.push(zone);
      }
    }

    return jsonResponse({ status: 'ok', updated, failed });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return jsonResponse({ status: 'error', message }, 500);
  }
});
