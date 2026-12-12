import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { requireAuthenticatedUser } from '../_shared/auth.ts';
import { GridStatusRequestSchema } from '../../../shared/schemas/grid.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { userClient } = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = GridStatusRequestSchema.safeParse(body);

    if (!parsed.success) {
      return jsonResponse({ status: 'unavailable', message: 'Invalid grid_zone' }, 400);
    }

    const { grid_zone } = parsed.data;
    const { data, error } = await userClient
      .from('grid_forecast')
      .select(
        'hour, carbon_intensity, renewable_percent, carbon_free_percent, dominant_source, total_generation_gw, is_preliminary, fetched_at'
      )
      .eq('grid_zone', grid_zone)
      .order('hour', { ascending: true })
      .limit(24);

    if (error) throw error;

    if (!data || data.length === 0) {
      return jsonResponse({
        status: 'unavailable',
        grid_zone,
        zone_name: grid_zone,
        current: null,
        forecast: [],
        message: 'Data unavailable for this grid zone.',
      });
    }

    return jsonResponse({
      status: 'ok',
      grid_zone,
      zone_name: grid_zone,
      current: data[0],
      forecast: data,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unauthorized';
    return jsonResponse({ status: 'unavailable', message }, message === 'Unauthorized' ? 401 : 500);
  }
});
