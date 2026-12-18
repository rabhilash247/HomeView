-- 0011_homeview_wallet.sql
-- HomeView Wallet schema (double-entry integer paise ledger, encrypted payout methods,
-- atomic withdrawals, idempotency keys, audit log, and strict RLS).

create table if not exists public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  available_paise bigint not null default 0 check (available_paise >= 0),
  pending_paise bigint not null default 0 check (pending_paise >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  direction text not null check (direction in ('credit', 'debit')),
  amount_paise bigint not null check (amount_paise > 0),
  kind text not null check (
    kind in (
      'earn_neighbour', 'earn_grid', 'earn_ev', 'spend_neighbour',
      'topup', 'withdrawal', 'withdrawal_reversal', 'adjustment', 'fee'
    )
  ),
  ref_type text not null,
  ref_id text not null,
  status text not null check (status in ('ready', 'pending', 'processing', 'sent', 'failed', 'returned')),
  note text not null,
  idempotency_key text not null unique,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (account_id, kind, ref_id)
);

create table if not exists public.wallet_payout_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  method_type text not null check (method_type in ('upi', 'bank')),
  label text not null,
  masked_detail text not null,
  encrypted_secret text not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.wallet_withdrawals (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  payout_method_id uuid not null references public.wallet_payout_methods(id),
  method_masked text not null,
  amount_paise bigint not null check (amount_paise > 0),
  fee_paise bigint not null default 0 check (fee_paise >= 0),
  status text not null check (status in ('requested', 'processing', 'sent', 'failed', 'on_hold')),
  provider_ref text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

alter table public.wallet_accounts enable row level security;
alter table public.wallet_ledger_entries enable row level security;
alter table public.wallet_payout_methods enable row level security;
alter table public.wallet_withdrawals enable row level security;
alter table public.wallet_audit_log enable row level security;

create policy "Users read own wallet account"
  on public.wallet_accounts for select to authenticated
  using (user_id = auth.uid());

create policy "Users read own ledger entries"
  on public.wallet_ledger_entries for select to authenticated
  using (exists (select 1 from public.wallet_accounts a where a.id = account_id and a.user_id = auth.uid()));

create policy "Users read own payout methods (masked)"
  on public.wallet_payout_methods for select to authenticated
  using (user_id = auth.uid());

create policy "Users read own withdrawals"
  on public.wallet_withdrawals for select to authenticated
  using (user_id = auth.uid());

create policy "Users read own wallet audit log"
  on public.wallet_audit_log for select to authenticated
  using (user_id = auth.uid());
