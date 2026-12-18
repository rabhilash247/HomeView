-- 0010_alert_notifications.sql
-- Real-time SMS alert preferences, OTP verification challenges,
-- and delivery audit log (separate from email-only Supabase Auth login).

create table if not exists public.alert_preferences (
  home_id uuid primary key references public.homes(id) on delete cascade,
  phone_e164 text not null default '',
  phone_verified boolean not null default false,
  sms_enabled boolean not null default true,
  notify_share_requests boolean not null default true,
  notify_faults boolean not null default true,
  notify_low_battery boolean not null default true,
  notify_clean_window boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Server-only OTP challenge table (SHA-256 hash only; no client access)
create table if not exists public.phone_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  phone_e164 text not null,
  otp_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_phone_otp_home_created
  on public.phone_otp_challenges (home_id, created_at desc);

create table if not exists public.alert_delivery_log (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  channel text not null default 'sms' check (channel = 'sms'),
  trigger_type text not null,
  recipient_masked text not null,
  message_preview text not null,
  provider text not null default 'sandbox',
  provider_message_id text,
  status text not null check (status in ('sent', 'sandbox', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_alert_delivery_log_home
  on public.alert_delivery_log (home_id, created_at desc);

alter table public.alert_preferences enable row level security;
alter table public.phone_otp_challenges enable row level security;
alter table public.alert_delivery_log enable row level security;

create policy "Home owners manage own alert preferences"
  on public.alert_preferences for all to authenticated
  using (exists (select 1 from public.homes h where h.id = home_id and h.owner_id = auth.uid()))
  with check (exists (select 1 from public.homes h where h.id = home_id and h.owner_id = auth.uid()));

create policy "Home owners read own alert delivery log"
  on public.alert_delivery_log for select to authenticated
  using (exists (select 1 from public.homes h where h.id = home_id and h.owner_id = auth.uid()));

-- Intentionally NO client RLS policies on phone_otp_challenges (service_role only)

do $$
begin
  alter publication supabase_realtime add table public.alert_delivery_log;
exception when duplicate_object then
  null;
end;
$$;
