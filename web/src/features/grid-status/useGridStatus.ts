import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { GridForecastPoint } from '@shared/schemas/grid';

export interface GridStatusResult {
  status: 'ok' | 'unavailable';
  gridZone: string;
  current: GridForecastPoint | null;
  forecast: GridForecastPoint[];
}

const PREVIEW_HOURLY_CARBON = [
  200, 195, 190, 185, 200, 225, 255, 275, 285, 295, 325, 115,
  120, 125, 135, 165, 205, 250, 295, 320, 305, 320, 240, 215,
];

function createLocalPreviewGridStatus(gridZone: string): GridStatusResult {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const fetchedAt = new Date().toISOString();

  const forecast: GridForecastPoint[] = Array.from({ length: 24 }, (_, idx) => {
    const dt = new Date(now.getTime() + idx * 3_600_000);
    const h = dt.getHours();
    const intensity = idx === 0 ? 320 : PREVIEW_HOURLY_CARBON[h] ?? 240;
    return {
      hour: dt.toISOString(),
      carbon_intensity: intensity,
      renewable_percent: 44,
      carbon_free_percent: 48,
      dominant_source: 'Solar (28%)',
      total_generation_gw: 18.2,
      is_preliminary: true,
      fetched_at: fetchedAt,
    };
  });

  return {
    status: 'ok',
    gridZone,
    current: forecast[0] ?? null,
    forecast,
  };
}

export function useGridStatus(gridZone: string | undefined) {
  const query = useQuery<GridStatusResult>({
    queryKey: ['grid-status', gridZone],
    enabled: Boolean(supabase && gridZone),
    staleTime: 60_000,
    queryFn: async () => {
      if (!supabase || !gridZone) {
        return { status: 'unavailable', gridZone: gridZone ?? '', current: null, forecast: [] };
      }

      const { data, error } = await supabase
        .from('grid_forecast')
        .select(
          'hour, carbon_intensity, renewable_percent, carbon_free_percent, dominant_source, total_generation_gw, is_preliminary, fetched_at'
        )
        .eq('grid_zone', gridZone)
        .order('hour', { ascending: true })
        .limit(24);

      if (error || !data || data.length === 0) {
        return { status: 'unavailable', gridZone, current: null, forecast: [] };
      }

      return {
        status: 'ok',
        gridZone,
        current: data[0] ?? null,
        forecast: data,
      };
    },
  });

  return {
    ...query,
    isLoading: isSupabaseConfigured ? query.isLoading : false,
    data: isSupabaseConfigured ? query.data : createLocalPreviewGridStatus(gridZone ?? 'IN-KA'),
  };
}
