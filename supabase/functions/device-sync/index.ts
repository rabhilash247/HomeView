import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { DeviceSyncRequestSchema } from '../../../shared/schemas/device.ts';

function faultMultiplier(mode: string): number {
  switch (mode) {
    case 'cable_chewed':
      return 0;
    case 'string_wire_chewed':
      return 0.5;
    case 'partial_shading':
      return 0.55;
    case 'dirty_panels':
      return 0.8;
    default:
      return 1;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { user, userClient } = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = DeviceSyncRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid sync request' }, 400);
    }

    const { home_id, fault_mode } = parsed.data;
    const { data: home, error: homeErr } = await userClient
      .from('homes')
      .select('id, latitude, longitude, solar_capacity_kw')
      .eq('id', home_id)
      .eq('owner_id', user.id)
      .single();

    if (homeErr || !home) {
      return jsonResponse({ error: 'Home not found' }, 403);
    }

    const { data: connections } = await userClient
      .from('device_connections')
      .select('id, kind, status')
      .eq('home_id', home_id)
      .eq('status', 'connected');

    const hasDevice = Boolean(connections && connections.length > 0);
    const source: 'device' | 'estimated' = hasDevice ? 'device' : 'estimated';

    // Derive expected solar from Open-Meteo irradiance (no API key required)
    const meteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${home.latitude}&longitude=${home.longitude}&current=shortwave_radiation&timezone=auto`;
    const meteoRes = await fetch(meteoUrl);
    let expectedSolarKw = 0;
    if (meteoRes.ok) {
      const meteoJson = (await meteoRes.json()) as {
        current?: { shortwave_radiation?: number };
      };
      const radiation = meteoJson.current?.shortwave_radiation ?? 0;
      expectedSolarKw = Number(
        Math.min(home.solar_capacity_kw, (radiation / 1000) * home.solar_capacity_kw * 0.85).toFixed(2)
      );
    }

    const solarKw =
      source === 'estimated'
        ? Number((expectedSolarKw * faultMultiplier(fault_mode)).toFixed(2))
        : expectedSolarKw;

    const { data: activeAppliances } = await userClient
      .from('appliances')
      .select('rated_kw')
      .eq('home_id', home_id)
      .eq('power_on', true);

    const homeKw = Number(
      Math.max(
        0.5,
        (activeAppliances ?? []).reduce((sum: number, a: { rated_kw: number }) => sum + a.rated_kw * 0.15, 0)
      ).toFixed(2)
    );

    const batteryKw = Number(Math.max(0, Math.min(3.5, solarKw - homeKw)).toFixed(2));
    const exportKw = Number(Math.max(0, solarKw - homeKw - batteryKw).toFixed(2));
    const recordedAt = new Date().toISOString();

    const serviceClient = createServiceClient();
    const { error: insertErr } = await serviceClient.from('energy_readings').insert({
      home_id,
      recorded_at: recordedAt,
      solar_kw: solarKw,
      expected_solar_kw: expectedSolarKw,
      home_kw: homeKw,
      battery_percent: 78,
      battery_kw: batteryKw,
      export_kw: exportKw,
      source,
    });

    if (insertErr) throw insertErr;

    return jsonResponse({
      source,
      recorded_at: recordedAt,
      solar_kw: solarKw,
      expected_solar_kw: expectedSolarKw,
      home_kw: homeKw,
      battery_percent: 78,
      battery_kw: batteryKw,
      export_kw: exportKw,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed';
    return jsonResponse({ error: message }, message === 'Unauthorized' ? 401 : 500);
  }
});
