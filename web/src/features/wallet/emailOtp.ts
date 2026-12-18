import { supabase } from '@/lib/supabase';

export function maskEmail(email: string): string {
  const [name = '', domain = ''] = email.trim().split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}

async function extractEdgeError(error: unknown, fallback: string): Promise<string> {
  const errObj = error as { message?: string; context?: Response } | null;
  if (errObj?.context && typeof errObj.context.json === 'function') {
    try {
      const payload = (await errObj.context.json()) as { error?: string };
      if (payload?.error) return payload.error;
    } catch {
      // fall through
    }
  }
  return errObj?.message || fallback;
}

/**
 * Sends a real 6-digit OTP to the signed-in user's email via the `wallet-email-otp`
 * Supabase Edge Function (Resend) — no magic sign-in link.
 */
export async function sendWalletEmailOtp(email: string | undefined): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  if (!email) {
    throw new Error('Sign in with your email first to receive an OTP.');
  }
  const { data, error } = await supabase.functions.invoke('wallet-email-otp', {
    body: { action: 'send' },
  });
  if (error) {
    throw new Error(await extractEdgeError(error, 'Failed to send OTP email.'));
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String((data as { error: unknown }).error));
  }
}

/**
 * Verifies the 6-digit email OTP server-side via `wallet-email-otp`.
 */
export async function verifyWalletEmailOtp(
  email: string | undefined,
  code: string
): Promise<void> {
  if (!supabase || !email) {
    throw new Error('Sign in with your email first.');
  }
  const clean = code.trim();
  if (!/^\d{6}$/.test(clean)) {
    throw new Error('Enter the 6-digit OTP sent to your email.');
  }
  const { data, error } = await supabase.functions.invoke('wallet-email-otp', {
    body: { action: 'verify', otp_code: clean },
  });
  if (error) {
    throw new Error(await extractEdgeError(error, 'Incorrect or expired OTP.'));
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String((data as { error: unknown }).error));
  }
}
