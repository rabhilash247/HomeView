import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { GridForecastPoint } from '@shared/schemas/grid';
import { getUpcoming24hForecast } from './r2ForecastModel';

export interface GridStatusResult {
  status: 'ok' | 'unavailable';
  gridZone: string;
  current: GridForecastPoint | null;
  forecast: GridForecastPoint[];
  message?: string;
}

const MAINLAND_INDIA_ZONE = 'IN';

export function useGridStatus(gridZone: string | undefined) {
  const effectiveZone =
    !gridZone || gridZone.startsWith('IN') ? MAINLAND_INDIA_ZONE : gridZone;

  const query = useQuery<GridStatusResult>({
    queryKey: ['grid-status-v5', effectiveZone],
    enabled: Boolean(isSupabaseConfigured && supabase),
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async () => {
      if (!supabase) {
        return {
          status: 'unavailable',
          gridZone: effectiveZone,
          current: null,
          forecast: [],
          message: 'Backend is not configured. Connect Supabase to load Electricity Maps v5 forecasts.',
        };
      }

      // 1. Call the secure backend Edge Function (fetches Electricity Maps v5 /v5/carbon-intensity/forecasts/latest)
      const { data: fnData, error: fnError } = await supabase.functions.invoke('grid-status', {
        body: { grid_zone: effectiveZone },
      });

      if (!fnError && fnData && typeof fnData === 'object') {
        const payload = fnData as {
          status?: 'ok' | 'unavailable';
          grid_zone?: string;
          forecast?: GridForecastPoint[];
          message?: string;
        };
        const upcoming = getUpcoming24hForecast(payload.forecast ?? []);
        if (payload.status === 'ok' && upcoming.length > 0) {
          return {
            status: 'ok',
            gridZone: payload.grid_zone ?? effectiveZone,
            current: upcoming[0] ?? null,
            forecast: upcoming,
          };
        }
        if (payload.message) {
          return {
            status: 'unavailable',
            gridZone: payload.grid_zone ?? effectiveZone,
            current: null,
            forecast: [],
            message: payload.message,
          };
        }
      }

      // 2. Fallback to upcoming rows already cached in public.grid_forecast for IN
      const currentHourIso = new Date(
        Math.floor(Date.now() / 3_600_000) * 3_600_000
      ).toISOString();

      const { data: rows, error: dbError } = await supabase
        .from('grid_forecast')
        .select(
          'hour, carbon_intensity, renewable_percent, carbon_free_percent, dominant_source, total_generation_gw, is_preliminary, fetched_at'
        )
        .eq('grid_zone', effectiveZone)
        .gte('hour', currentHourIso)
        .order('hour', { ascending: true })
        .limit(24);

      if (dbError) {
        throw new Error(dbError.message);
      }

      const upcoming = getUpcoming24hForecast(rows ?? []);
      if (upcoming.length === 0) {
        return {
          status: 'unavailable',
          gridZone: effectiveZone,
          current: null,
          forecast: [],
          message:
            fnError?.message ||
            'Live 24-hour forecast unavailable for Mainland India (IN). Ensure ELECTRICITY_MAPS_API_KEY is set in Supabase Secrets.',
        };
      }

      return {
        status: 'ok',
        gridZone: effectiveZone,
        current: upcoming[0] ?? null,
        forecast: upcoming,
      };
    },
  });

  return {
    ...query,
    isLoading: isSupabaseConfigured ? query.isLoading : false,
    data: isSupabaseConfigured
      ? query.data
      : {
          status: 'unavailable' as const,
          gridZone: effectiveZone,
          current: null,
          forecast: [],
          message: 'Backend is not configured. Connect Supabase to load Electricity Maps v5 forecasts.',
        },
  };
}
