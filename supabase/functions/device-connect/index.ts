import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { DeviceConnectRequestSchema } from '../../../shared/schemas/device.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { user, userClient } = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = DeviceConnectRequestSchema.safeParse(body);

    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid device connection payload' }, 400);
    }

    const payload = parsed.data;

    // Verify caller owns the home
    const { data: home, error: homeErr } = await userClient
      .from('homes')
      .select('id')
      .eq('id', payload.home_id)
      .eq('owner_id', user.id)
      .single();

    if (homeErr || !home) {
      return jsonResponse({ error: 'Home not found or unauthorized' }, 403);
    }

    const serviceClient = createServiceClient();
    const secretName = `homeview_${payload.home_id}_${payload.kind}_${Date.now()}`;

    const { data: secretId, error: vaultErr } = await serviceClient.rpc('store_device_secret', {
      p_name: secretName,
      p_secret: payload.access_key,
    });

    if (vaultErr || !secretId) {
      throw new Error('Failed to store device credential in Vault');
    }

    const { data: row, error: upsertErr } = await serviceClient
      .from('device_connections')
      .upsert(
        {
          home_id: payload.home_id,
          kind: payload.kind,
          brand: payload.brand,
          device_identifier: payload.device_identifier,
          endpoint_url: payload.endpoint_url || null,
          vault_secret_id: secretId,
          consent_granted: payload.consent_granted,
          status: 'connected',
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: 'home_id,kind' }
      )
      .select('id, kind, brand, device_identifier, status, last_synced_at')
      .single();

    if (upsertErr) throw upsertErr;

    return jsonResponse(row);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to connect device';
    return jsonResponse({ error: message }, message === 'Unauthorized' ? 401 : 500);
  }
});
