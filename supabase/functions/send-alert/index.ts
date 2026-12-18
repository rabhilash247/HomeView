import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { TestEmailAlertSchema } from '../../../shared/schemas/alerts.ts';

interface DbWebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  schema: string;
  record: Record<string, unknown> | null;
}

function maskEmail(email: string): string {
  const [name = '', domain = ''] = email.trim().split('@');
  if (!domain) return '***';
  return `${name.slice(0, 2)}***@${domain}`;
}

async function sendEmailViaResend(to: string, subject: string, text: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  const from = Deno.env.get('RESEND_FROM_EMAIL')?.trim() || 'HomeView Alerts <onboarding@resend.dev>';

  if (!apiKey) {
    return {
      provider: 'sandbox',
      status: 'sandbox' as const,
      providerMessageId: `sbx_email_${crypto.randomUUID().slice(0, 10)}`,
      errorMessage: null,
    };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      provider: 'resend',
      status: 'failed' as const,
      providerMessageId: null,
      errorMessage: data.message ?? `Resend HTTP ${res.status}`,
    };
  }

  return {
    provider: 'resend',
    status: 'sent' as const,
    providerMessageId: data.id ?? null,
    errorMessage: null,
  };
}

/**
 * Real-time Email Notification Dispatcher.
 * Supports:
 *  1. Supabase Database Webhook (`x-webhook-secret` header) on INSERT into `share_requests` or `activity_log`.
 *  2. Authenticated test email alert from Settings → Account (Bearer JWT).
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const serviceClient = createServiceClient();
    const webhookHeader = req.headers.get('x-webhook-secret');
    const configuredSecret = Deno.env.get('ALERT_WEBHOOK_SECRET');

    let targetHomeId: string | null = null;
    let triggerType = 'test_alert';
    let subject = 'HomeView Energy Alert';
    let message = '';
    let fallbackEmail: string | null = null;

    if (webhookHeader) {
      if (!configuredSecret || webhookHeader !== configuredSecret) {
        return jsonResponse({ error: 'Invalid webhook secret' }, 401);
      }

      const payload = (await req.json()) as DbWebhookPayload;
      const rec = payload.record;
      if (!rec) return jsonResponse({ ignored: true });

      if (payload.table === 'share_requests' && payload.type === 'INSERT') {
        targetHomeId = String(rec.target_home_id ?? '');
        triggerType = 'share_request';
        const fromLabel = String(rec.counterparty_label ?? 'A neighbour');
        const kw = Number(rec.kw ?? 0).toFixed(1);
        const mins = Number(rec.duration_min ?? 60);
        subject = `HomeView: ${fromLabel} requested ${kw} kW of solar`;
        message = `${fromLabel} requested ${kw} kW of solar for ${mins} minutes. Open HomeView → Energy Share to respond.`;
      } else if (payload.table === 'activity_log' && payload.type === 'INSERT') {
        targetHomeId = String(rec.home_id ?? '');
        triggerType = 'fault_or_activity';
        const title = String(rec.title ?? 'Home energy event');
        const detail = String(rec.detail ?? '');
        subject = `HomeView Alert: ${title}`;
        message = `${title}${detail ? ` — ${detail}` : ''}`;
      } else {
        return jsonResponse({ ignored: true, table: payload.table });
      }
    } else {
      const { user, userClient } = await requireAuthenticatedUser(req);
      const body = await req.json();
      const parsed = TestEmailAlertSchema.safeParse(body);
      if (!parsed.success) {
        return jsonResponse({ error: 'Invalid email alert payload', details: parsed.error.flatten() }, 400);
      }

      const { data: home } = await userClient
        .from('homes')
        .select('id, city')
        .eq('id', parsed.data.home_id)
        .eq('owner_id', user.id)
        .single();
      if (!home) return jsonResponse({ error: 'Home not found or unauthorized' }, 403);

      targetHomeId = home.id;
      fallbackEmail = user.email ?? null;
      subject = parsed.data.subject ?? 'HomeView: Email notifications are active';
      message =
        parsed.data.message ??
        `Real-time email notifications are active for your HomeView home in ${home.city}.`;
    }

    if (!targetHomeId) {
      return jsonResponse({ ignored: true, reason: 'No target home_id' });
    }

    const { data: prefs } = await serviceClient
      .from('alert_preferences')
      .select('*')
      .eq('home_id', targetHomeId)
      .maybeSingle();

    const recipientEmail = (prefs?.email || fallbackEmail || '').trim();
    const enabled = prefs ? Boolean(prefs.email_enabled) : true;

    if (!recipientEmail || !enabled) {
      return jsonResponse({
        ok: false,
        skipped: true,
        reason: 'Email notifications are disabled or no email is configured.',
      });
    }

    const delivery = await sendEmailViaResend(recipientEmail, subject, message);

    await serviceClient.from('alert_delivery_log').insert({
      home_id: targetHomeId,
      channel: 'email',
      trigger_type: triggerType,
      recipient_masked: maskEmail(recipientEmail),
      message_preview: message.slice(0, 140),
      provider: delivery.provider,
      provider_message_id: delivery.providerMessageId,
      status: delivery.status,
      error_message: delivery.errorMessage,
    });

    return jsonResponse({ ok: delivery.status !== 'failed', delivery });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Email alert dispatch failed' }, 500);
  }
});
