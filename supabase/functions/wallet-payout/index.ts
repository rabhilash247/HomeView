import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { requireAuthenticatedUser } from '../_shared/auth.ts';

/**
 * Real UPI Payout via RazorpayX Payouts API (PhonePe @ybl/@ibl/@axl, GPay, Paytm, any UPI).
 * Requires these secrets in Supabase Edge Functions → Secrets:
 *  - RAZORPAYX_KEY_ID
 *  - RAZORPAYX_KEY_SECRET
 *  - RAZORPAYX_ACCOUNT_NUMBER (your RazorpayX current/virtual account number)
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { user } = await requireAuthenticatedUser(req);
    const body = await req.json();
    const amountPaise = Math.trunc(Number(body?.amount_paise ?? 0));
    const upiAddress = String(body?.upi_id ?? '').trim();
    const idempotencyKey = String(body?.idempotency_key ?? '').trim();

    if (!Number.isInteger(amountPaise) || amountPaise < 10_000) {
      return jsonResponse({ error: 'Minimum withdrawal is ₹100.00.' }, 400);
    }
    if (!upiAddress) {
      return jsonResponse({ error: 'Missing PhonePe / UPI address.' }, 400);
    }

    const keyId = Deno.env.get('RAZORPAYX_KEY_ID')?.trim();
    const keySecret = Deno.env.get('RAZORPAYX_KEY_SECRET')?.trim();
    const accountNumber = Deno.env.get('RAZORPAYX_ACCOUNT_NUMBER')?.trim();

    if (!keyId || !keySecret || !accountNumber) {
      return jsonResponse(
        {
          error:
            'Real UPI payouts need a connected RazorpayX account. Add RAZORPAYX_KEY_ID, RAZORPAYX_KEY_SECRET, and RAZORPAYX_ACCOUNT_NUMBER in Supabase Edge Function Secrets to send real money to PhonePe.',
        },
        503
      );
    }

    const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;

    // 1. Create or reuse Contact
    const contactRes = await fetch('https://api.razorpay.com/v1/contacts', {
      method: 'POST',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: user.email?.split('@')[0] ?? 'HomeView User',
        email: user.email,
        type: 'customer',
        reference_id: user.id,
      }),
    });
    const contact = await contactRes.json();
    if (!contactRes.ok || !contact.id) {
      return jsonResponse({ error: contact.error?.description ?? 'RazorpayX contact creation failed.' }, 502);
    }

    // 2. Create VPA (PhonePe / UPI) Fund Account
    const faRes = await fetch('https://api.razorpay.com/v1/fund_accounts', {
      method: 'POST',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contact_id: contact.id,
        account_type: 'vpa',
        vpa: { address: upiAddress },
      }),
    });
    const fundAccount = await faRes.json();
    if (!faRes.ok || !fundAccount.id) {
      return jsonResponse({ error: fundAccount.error?.description ?? 'Invalid PhonePe / UPI ID.' }, 502);
    }

    // 3. Execute UPI Payout
    const payoutRes = await fetch('https://api.razorpay.com/v1/payouts', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'X-Payout-Idempotency': idempotencyKey.slice(0, 36) } : {}),
      },
      body: JSON.stringify({
        account_number: accountNumber,
        fund_account_id: fundAccount.id,
        amount: amountPaise,
        currency: 'INR',
        mode: 'UPI',
        purpose: 'payout',
        queue_if_low_balance: false,
        reference_id: idempotencyKey.slice(0, 40),
        narration: 'HomeView Energy Withdrawal',
      }),
    });
    const payout = await payoutRes.json();
    if (!payoutRes.ok || !payout.id) {
      return jsonResponse({ error: payout.error?.description ?? 'RazorpayX UPI payout failed.' }, 502);
    }

    return jsonResponse({
      ok: true,
      payout_id: payout.id,
      status: payout.status,
      utr: payout.utr ?? null,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Withdrawal failed.' }, 500);
  }
});
