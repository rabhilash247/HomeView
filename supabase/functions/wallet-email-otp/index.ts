import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';

async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { user } = await requireAuthenticatedUser(req);
    const email = user.email?.trim();
    if (!email) {
      return jsonResponse({ error: 'No email on your account.' }, 400);
    }

    const body = await req.json();
    const action = body?.action as string | undefined;
    const serviceClient = createServiceClient();

    if (action === 'send') {
      const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
      if (!apiKey) {
        return jsonResponse({ error: 'RESEND_API_KEY is not configured in Supabase Secrets.' }, 503);
      }

      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const otpHash = await sha256Hex(`${user.id}:${email}:${otpCode}`);
      const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

      await serviceClient.from('wallet_email_otps').insert({
        user_id: user.id,
        email,
        otp_hash: otpHash,
        expires_at: expiresAt,
      });

      const from = Deno.env.get('RESEND_FROM_EMAIL')?.trim() || 'HomeView Wallet <onboarding@resend.dev>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: `HomeView Wallet OTP: ${otpCode}`,
          text: `Your HomeView Wallet verification code is ${otpCode}.\n\nEnter this 6-digit code in HomeView. It expires in 10 minutes.\n\nIf you did not request this, you can safely ignore this email.`,
        }),
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        return jsonResponse({ error: resData.message ?? `Email send failed (${res.status})` }, 502);
      }

      return jsonResponse({ ok: true, id: resData.id ?? null });
    }

    if (action === 'verify') {
      const otpCode = String(body?.otp_code ?? '').trim();
      if (!/^\d{6}$/.test(otpCode)) {
        return jsonResponse({ error: 'Enter the 6-digit OTP.' }, 400);
      }

      const { data: challenge } = await serviceClient
        .from('wallet_email_otps')
        .select('*')
        .eq('user_id', user.id)
        .eq('email', email)
        .is('consumed_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!challenge) {
        return jsonResponse({ error: 'No active OTP found. Tap Resend.' }, 400);
      }
      if (new Date(challenge.expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: 'OTP expired. Tap Resend.' }, 400);
      }
      if (challenge.attempts >= 5) {
        return jsonResponse({ error: 'Too many wrong attempts. Tap Resend.' }, 429);
      }

      const expectedHash = await sha256Hex(`${user.id}:${email}:${otpCode}`);
      if (expectedHash !== challenge.otp_hash) {
        await serviceClient
          .from('wallet_email_otps')
          .update({ attempts: challenge.attempts + 1 })
          .eq('id', challenge.id);
        return jsonResponse({ error: 'Incorrect 6-digit OTP.' }, 400);
      }

      await serviceClient
        .from('wallet_email_otps')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', challenge.id);

      return jsonResponse({ ok: true, verified: true });
    }

    return jsonResponse({ error: 'Invalid action' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'OTP error' }, 500);
  }
});
