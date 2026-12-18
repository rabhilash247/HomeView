-- 0014_wallet_email_otps.sql
-- Server-only SHA-256 6-digit Email OTP challenges for Wallet actions (sent via Resend).

create table if not exists public.wallet_email_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  otp_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_email_otps_user
  on public.wallet_email_otps (user_id, created_at desc);

alter table public.wallet_email_otps enable row level security;
-- Intentionally NO client RLS policies (service_role only)
